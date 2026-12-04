import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { getDb } from "@/lib/db/client";
import { decryptSecret, encryptSecret } from "@/lib/instagram/backend/encryption";
import { composeRadarCaption } from "@/lib/instagram-radar/captions";
import { radarConfigFromQueue } from "@/lib/instagram-radar/radar-config";
import { requireRadar } from "@/lib/instagram-radar/backend/radar-service";
import { allocateRadarSlots, RADAR_LEAD_MINUTES } from "@/lib/instagram-radar/schedule";
import { getQueueById, type VideoQueueRecord } from "@/lib/video-queue/backend/queue-repository";
import { downloadYoutubeVideo } from "@/lib/youtube-import/backend/download-service";
import { YoutubeImportError } from "@/lib/youtube-import/backend/errors";
import { fetchYoutubeMetadata } from "@/lib/youtube-import/backend/youtube-api";
import { YOUTUBE_DOWNLOAD_MAX_MB, YOUTUBE_DOWNLOAD_MAX_MINUTES, YOUTUBE_SOURCE_MAX_SECONDS, type YoutubeSection } from "@/lib/youtube-import/download";
import { parseYoutubeUrl } from "@/lib/youtube-import/url";
import { refreshYoutubeAccess, startYoutubeUpload, transferYoutubeVideo, youtubeOAuthConfig } from "./google";
import type { YoutubeRadarDashboard } from "../types";
import { getUploadPause } from "./upload-pause";

const maxBytes = YOUTUBE_DOWNLOAD_MAX_MB * 1024 * 1024;
const partMaxSeconds = YOUTUBE_DOWNLOAD_MAX_MINUTES * 60;
const partMinBudgetMs = 195_000;
const maxLinks = 200;
const cronGraceMs = 6 * 60_000;

export async function saveYoutubeRadarChannel(userId: string, radarId: string, channel: { id: string; title: string; refreshToken: string }) {
  const radar = await requireRadar(userId, radarId);
  if (radar.status === "ARCHIVED") throw new YoutubeImportError("Este Radar foi cancelado.", "ARCHIVED", 409);
  const encrypted = encryptSecret(channel.refreshToken);
  try {
    const rows = await getDb()`
      insert into youtube_radar_channels (radar_id, user_id, channel_id, channel_title, refresh_token_encrypted)
      values (${radar.id}, ${userId}, ${channel.id}, ${channel.title}, ${encrypted})
      on conflict (radar_id) do update set channel_id = excluded.channel_id, channel_title = excluded.channel_title,
        refresh_token_encrypted = excluded.refresh_token_encrypted, needs_reconnect = false
      where youtube_radar_channels.user_id = excluded.user_id and (
        youtube_radar_channels.channel_id = excluded.channel_id or (
          youtube_radar_channels.refresh_token_encrypted = '' and not exists (
            select 1 from youtube_radar_jobs j where j.radar_id = excluded.radar_id
          )
        )
      )
      returning radar_id
    `;
    if (rows.length) return;
  } catch (error) {
    if ((error as { code?: string })?.code !== "23505") throw error;
    throw new YoutubeImportError("Este canal já está vinculado a outro Radar.", "CHANNEL_IN_USE", 409);
  }
  throw new YoutubeImportError("Selecione o mesmo canal já vinculado a este Radar.", "WRONG_CHANNEL", 409);
}

export async function youtubeRadarDashboard(userId: string, radarId: string): Promise<YoutubeRadarDashboard> {
  await requireRadar(userId, radarId);
  if (!youtubeOAuthConfig()) return { configured: false, channel: null, jobs: [], uploadPause: null };
  const db = getDb();
  const [channels, jobs] = await Promise.all([
    db`select c.channel_id, c.channel_title, c.needs_reconnect, (c.refresh_token_encrypted = '') as disconnected,
              p.retry_at, p.reason
       from youtube_radar_channels c
       left join lateral (
         select retry_at, reason from youtube_radar_upload_pauses
         where scope_key in ('project', 'channel:' || c.channel_id) and retry_at > now()
         order by retry_at desc limit 1
       ) p on true
       where c.radar_id = ${radarId} and c.user_id = ${userId}`,
    db`select j.* from youtube_radar_jobs j join youtube_radar_channels c using (radar_id)
       where j.radar_id = ${radarId} and c.user_id = ${userId} order by j.created_at, j.source_video_id, j.part_number`,
  ]);
  const channel = channels[0];
  return {
    configured: true,
    channel: channel ? { id: channel.channel_id, title: channel.channel_title, needsReconnect: channel.needs_reconnect, disconnected: channel.disconnected } : null,
    uploadPause: channel?.retry_at ? { until: new Date(channel.retry_at).toISOString(), reason: channel.reason } : null,
    jobs: jobs.map((row) => ({
      id: row.id, sourceVideoId: row.source_video_id, title: row.title, caption: row.caption, status: row.status,
      visibility: row.visibility, publishedVisibility: row.published_visibility, publishNow: row.publish_now,
      publishedVideoId: row.published_video_id, error: row.error_message,
      partNumber: row.part_number, partCount: row.part_count,
      canSplit: row.status === "FAILED" && row.part_count === 1 && !row.upload_url_encrypted &&
        /^(Nenhum MP4 disponível|O vídeo excede o limite|A duração do vídeo excede)/.test(row.error_message ?? ""),
    })),
  };
}

export async function mutateYoutubeRadar(userId: string, radarId: string, body: Record<string, unknown>) {
  const radar = await requireRadar(userId, radarId);
  if (radar.status === "ARCHIVED") throw new YoutubeImportError("Este Radar foi cancelado.", "ARCHIVED", 409);
  if (!youtubeOAuthConfig()) throw new YoutubeImportError("A conexão com o YouTube ainda precisa ser configurada.", "NOT_CONFIGURED", 503);
  const db = getDb();
  const [channel] = await db`
    select needs_reconnect, (refresh_token_encrypted = '') as disconnected, channel_id
    from youtube_radar_channels where radar_id = ${radarId} and user_id = ${userId}
  `;
  if (!channel) throw new YoutubeImportError("Conecte o canal do YouTube primeiro.", "CHANNEL_REQUIRED", 409);
  const requireCaption = radar.radar?.missingCaptionPolicy === "REVIEW";

  if (body.action === "disconnect" && body.confirmed === true) {
    if (body.channelId !== channel.channel_id) throw new YoutubeImportError("O canal mudou. Recarregue o Radar e tente novamente.", "CHANNEL_CHANGED", 409);
    const rows = await db`
      update youtube_radar_channels c set refresh_token_encrypted = '', needs_reconnect = true
      where c.radar_id = ${radarId} and c.user_id = ${userId} and c.channel_id = ${channel.channel_id}
        and not exists (select 1 from youtube_radar_jobs j where j.radar_id = c.radar_id and j.status = 'RUNNING' and j.lock_until > now())
      returning c.radar_id
    `;
    if (!rows.length) throw new YoutubeImportError("Aguarde o envio em andamento ou recarregue o Radar e tente novamente.", "CHANNEL_BUSY", 409);
    return { added: 0, queued: 0 };
  }
  if (channel.disconnected) throw new YoutubeImportError("Conecte o canal do YouTube novamente.", "CHANNEL_REQUIRED", 409);

  if (body.action === "publish_all" && body.confirmed === true) {
    if (radar.status === "PAUSED") throw new YoutubeImportError("Retome o Radar antes de publicar.", "PAUSED", 409);
    if (channel.needs_reconnect) throw new YoutubeImportError("Reconecte o canal do YouTube para publicar.", "RECONNECT", 409);
    const rows = await db`
      update youtube_radar_jobs set publish_now = true
      where radar_id = ${radarId} and status = 'QUEUED' and (not ${requireCaption} or caption is not null)
      returning id
    `;
    return { added: 0, queued: rows.length };
  }
  if (body.action === "caption" && typeof body.itemId === "string" && /^[a-f0-9-]{36}$/i.test(body.itemId) && typeof body.caption === "string" && body.caption.length <= 2200) {
    await db`update youtube_radar_jobs set caption = ${body.caption.trim() || null} where radar_id = ${radarId} and id::text = ${body.itemId} and status = 'QUEUED'`;
    return { added: 0, queued: 0 };
  }
  if (body.action === "retry" && typeof body.itemId === "string") {
    const split = body.splitLongVideo === true;
    await db`
      update youtube_radar_jobs set status = 'QUEUED', attempts = 0, next_attempt_at = now(), error_message = null,
        split_long_video = split_long_video or ${split}
      where radar_id = ${radarId} and id::text = ${body.itemId} and status = 'FAILED'
        and (not ${split} or (part_count = 1 and upload_url_encrypted is null))
    `;
    return { added: 0, queued: 0 };
  }
  if (body.action !== "add" || body.authorized !== true || typeof body.links !== "string" || body.links.length > 65_536 ||
    (body.visibility !== "private" && body.visibility !== "unlisted" && body.visibility !== "public") || typeof body.madeForKids !== "boolean") {
    throw new YoutubeImportError("Confirme a autorização, a visibilidade e o público dos vídeos.", "BAD_BODY", 400);
  }
  const tokens = body.links.trim().split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > maxLinks) throw new YoutubeImportError(`Cole de 1 a ${maxLinks} links do YouTube.`, "INVALID_URL", 400);
  const videoIds = new Set<string>();
  for (const token of tokens) {
    const parsed = parseYoutubeUrl(token);
    if (!parsed.ok) throw new YoutubeImportError("Há um link inválido. Use links de vídeos ou Shorts do YouTube.", "INVALID_URL", 400);
    videoIds.add(parsed.videoId);
  }
  const rows = await db`
    with connected as (
      select radar_id from youtube_radar_channels
      where radar_id = ${radarId} and user_id = ${userId} and channel_id = ${channel.channel_id} and refresh_token_encrypted <> ''
      for update
    )
    insert into youtube_radar_jobs (radar_id, source_video_id, visibility, made_for_kids, split_long_video, created_at)
    select connected.radar_id, input.id, ${body.visibility}, ${body.madeForKids}, ${body.splitLongVideo === true}, statement_timestamp() + input.position * interval '1 microsecond'
    from connected cross join unnest(${[...videoIds]}::text[]) with ordinality input(id, position)
    on conflict (radar_id, source_video_id, part_number) do nothing returning id
  `;
  return { added: rows.length, queued: 0 };
}

async function automaticSlot(queue: VideoQueueRecord, now: Date) {
  if (queue.status !== "ACTIVE") return null;
  const config = radarConfigFromQueue(queue);
  const from = new Date(now.getTime() - cronGraceMs - RADAR_LEAD_MINUTES * 60_000);
  const history = await getDb()`
    select completed_at from youtube_radar_jobs where radar_id = ${queue.id} and status = 'PUBLISHED'
      and completed_at >= ${new Date(now.getTime() - 48 * 60 * 60_000).toISOString()}
  `;
  const occupied = history.map((row) => ({ at: new Date(row.completed_at), own: true }));
  const [slot] = allocateRadarSlots({ config, now: from, until: now, occupied, count: 1, accountDailyCap: config.postsPerDay }).slots;
  return slot ?? null;
}

async function claimJob(queue: VideoQueueRecord, slot: Date | null, now: Date) {
  const requireCaption = queue.radar?.missingCaptionPolicy === "REVIEW";
  const waitForFirst = queue.schedule.notReadyPolicy === "WAIT";
  const token = randomUUID();
  const db = getDb();
  try {
    const [job] = await db`
      with candidate as (
        select j.id from youtube_radar_jobs j join youtube_radar_channels c using (radar_id)
        join video_queues q on q.id = j.radar_id
        where j.radar_id = ${queue.id} and not c.needs_reconnect and c.refresh_token_encrypted <> '' and q.status not in ('ARCHIVED', 'PAUSED')
          and not exists (select 1 from youtube_radar_upload_pauses p where p.scope_key in ('project', 'channel:' || c.channel_id)
            and p.retry_at > ${now.toISOString()})
          and not exists (select 1 from youtube_radar_jobs earlier_part where earlier_part.radar_id = j.radar_id
            and earlier_part.source_video_id = j.source_video_id and earlier_part.part_number < j.part_number and earlier_part.status <> 'PUBLISHED')
          and (j.publish_now or (q.status = 'ACTIVE' and (${Boolean(slot)} or j.status = 'RUNNING' or j.upload_url_encrypted is not null)))
          and (j.status = 'RUNNING' and j.lock_until <= ${now.toISOString()} or (
            j.status = 'QUEUED' and j.next_attempt_at <= ${now.toISOString()}
            and (not ${requireCaption} or j.caption is not null)
            and not exists (select 1 from youtube_radar_jobs r where r.radar_id = j.radar_id and r.status = 'RUNNING')
            and (j.publish_now or not ${waitForFirst} or not exists (
              select 1 from youtube_radar_jobs earlier where earlier.radar_id = j.radar_id and earlier.status = 'QUEUED'
                and (earlier.created_at, earlier.source_video_id, earlier.part_number) < (j.created_at, j.source_video_id, j.part_number)
            ))
          ))
        order by (j.status = 'RUNNING') desc, j.publish_now desc, j.created_at, j.source_video_id, j.part_number
        limit 1 for update of j, c skip locked
      )
      update youtube_radar_jobs j set status = 'RUNNING', lock_token = ${token}, lock_until = now() + interval '5 minutes',
        started_at = now(), attempts = j.attempts + 1,
        slot_at = case when j.upload_url_encrypted is not null then j.slot_at
          when j.publish_now then null else ${slot?.toISOString() ?? null}::timestamptz end
      from candidate, youtube_radar_channels c where j.id = candidate.id and c.radar_id = j.radar_id
      returning j.*, c.refresh_token_encrypted, c.channel_id
    `;
    return job ? { job, token } : null;
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") return null;
    throw error;
  }
}

async function loadSource(userId: string, videoId: string, signal: AbortSignal, section?: YoutubeSection) {
  const response = await downloadYoutubeVideo(userId, videoId, signal, section);
  if (!response.ok || !response.body) throw new YoutubeImportError("O baixador não devolveu um MP4 utilizável.", "DOWNLOAD_FAILED", 422);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new YoutubeImportError("O vídeo excede o limite do baixador.", "DOWNLOAD_LIMIT", 422);
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  if (size === 0) throw new YoutubeImportError("O vídeo devolvido está vazio.", "DOWNLOAD_FAILED", 422);
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes, hash: createHash("sha256").update(bytes).digest("hex") };
}

async function createParts(jobId: string, token: string, duration: number, maxSeconds: number) {
  if (duration > YOUTUBE_SOURCE_MAX_SECONDS) throw new YoutubeImportError("Este vídeo passa do limite de 12 horas do Radar.", "SOURCE_TOO_LONG", 422);
  const count = Math.ceil(duration / maxSeconds);
  const partSeconds = duration - (count - 1) * maxSeconds < 30 ? Math.ceil(duration / count) : maxSeconds;
  const rows = await getDb()`
    with first_part as (
      update youtube_radar_jobs set part_count = ${count}, part_start = 0, part_end = ${partSeconds}
      where id = ${jobId} and lock_token = ${token} and part_count = 1 and upload_url_encrypted is null
      returning *
    ), other_parts as (
      insert into youtube_radar_jobs (radar_id, source_video_id, visibility, made_for_kids, caption, publish_now, split_long_video,
        created_at, next_attempt_at, part_number, part_count, part_start, part_end)
      select radar_id, source_video_id, visibility, made_for_kids, caption, publish_now, true, created_at, next_attempt_at,
        n, part_count, (n - 1) * ${partSeconds}::int, least(n * ${partSeconds}::int, ${duration}::int)
      from first_part cross join generate_series(2, ${count}::int) as n
    )
    select part_count, part_start, part_end from first_part
  `;
  return rows[0] ?? null;
}

async function processYoutubeRadarJob(radarId: string, clock: () => Date, manualOnly = false, timeBudgetMs = 260_000) {
  const now = clock();
  const queue = await getQueueById(radarId);
  if (!queue || queue.kind !== "INSTAGRAM_RADAR" || queue.status === "ARCHIVED" || queue.status === "PAUSED") return false;
  const slot = manualOnly ? null : await automaticSlot(queue, now);
  const claimed = await claimJob(queue, slot, now);
  if (!claimed) return false;
  const { job, token } = claimed;
  const db = getDb();
  const signal = AbortSignal.timeout(timeBudgetMs);
  const yieldJob = () => db`
    update youtube_radar_jobs set status = 'QUEUED', next_attempt_at = now(), attempts = greatest(attempts - 1, 0),
      lock_token = null, lock_until = null where id = ${job.id} and lock_token = ${token}
  `;
  let hasSession = Boolean(job.upload_url_encrypted);
  try {
    const [connected] = await db`
      select 1 from youtube_radar_channels where radar_id = ${queue.id} and channel_id = ${job.channel_id}
        and refresh_token_encrypted = ${job.refresh_token_encrypted} and not needs_reconnect
    `;
    if (!connected) throw new YoutubeImportError("A conexão do canal mudou. O vídeo aguarda uma nova tentativa.", "CHANNEL_CHANGED", 503);
    const accessToken = await refreshYoutubeAccess(decryptSecret(job.refresh_token_encrypted));
    const session = job.upload_url_encrypted ? decryptSecret(job.upload_url_encrypted) : null;
    let outcome = session ? await transferYoutubeVideo({ url: session, token: accessToken, size: job.upload_size, signal }) : { offset: 0 };
    if ("offset" in outcome) {
      const metadata = !session ? await fetchYoutubeMetadata(job.source_video_id, job.split_long_video ? { accessToken } : {}).catch(() => null) : null;
      const duration = Math.ceil(metadata?.durationSeconds ?? 0);
      const canPlan = job.split_long_video && job.part_count === 1 && !session;
      if (canPlan && duration > partMaxSeconds) {
        const firstPart = await createParts(job.id, token, duration, partMaxSeconds);
        if (!firstPart) return true;
        Object.assign(job, firstPart);
      }
      const section = job.part_count > 1 ? { start: job.part_start, end: job.part_end } : undefined;
      if (section && timeBudgetMs < partMinBudgetMs) {
        await yieldJob();
        return false;
      }
      let file;
      try {
        file = await loadSource(queue.userId, job.source_video_id, signal, section);
      } catch (error) {
        if (!canPlan || section || !(error instanceof YoutubeImportError) || error.code !== "DOWNLOAD_LIMIT" || duration < 2) throw error;
        const firstPart = await createParts(job.id, token, duration, Math.ceil(duration / 2));
        if (!firstPart) return true;
        await yieldJob();
        return true;
      }
      let url = session;
      if (session && (file.bytes.length !== job.upload_size || file.hash !== job.upload_sha256)) {
        throw new YoutubeImportError("O arquivo mudou desde o envio inicial. Confira o YouTube Studio.", "UPLOAD_CHANGED", 409);
      }
      if (!url) {
        const suffix = job.part_count > 1 ? ` (Parte ${job.part_number}/${job.part_count})` : "";
        const baseTitle = (metadata?.title ?? `Vídeo ${job.source_video_id}`).replace(/[<>]/g, "").trim() || `Vídeo ${job.source_video_id}`;
        const title = baseTitle.slice(0, 100 - suffix.length) + suffix;
        const [position] = await db`
          select count(*)::int as total, count(*) filter (where (j.created_at, j.source_video_id, j.part_number)
            <= (current_job.created_at, current_job.source_video_id, current_job.part_number))::int as number
          from youtube_radar_jobs j join youtube_radar_jobs current_job on current_job.id = ${job.id} and current_job.radar_id = j.radar_id
        `;
        const description = composeRadarCaption({
          ownCaption: job.caption, title, template: queue.captionTemplate, hashtags: queue.radar?.hashtags ?? "",
          radarName: queue.name, numero: position.number, total: position.total,
        }).replace(/[<>]/g, "");
        url = await startYoutubeUpload({
          token: accessToken, title, description, visibility: job.visibility, madeForKids: job.made_for_kids, size: file.bytes.length, signal,
        });
        const saved = await db`
          update youtube_radar_jobs set upload_url_encrypted = ${encryptSecret(url)}, upload_size = ${file.bytes.length},
            upload_sha256 = ${file.hash}, title = ${title} where id = ${job.id} and lock_token = ${token} returning id
        `;
        if (!saved.length) return true;
        hasSession = true;
      }
      if (outcome.offset >= file.bytes.length) throw new YoutubeImportError("O YouTube ainda está confirmando o upload.", "UPLOAD_PENDING", 502);
      outcome = await transferYoutubeVideo({
        url, token: accessToken, size: file.bytes.length, bytes: file.bytes.subarray(outcome.offset), offset: outcome.offset, signal,
      });
    }
    if ("offset" in outcome) throw new YoutubeImportError("O upload ainda está incompleto.", "UPLOAD_PENDING", 502);
    await db`
      update youtube_radar_jobs set status = 'PUBLISHED', published_video_id = ${outcome.id}, published_visibility = ${outcome.visibility},
        completed_at = now(), lock_token = null, lock_until = null, error_message = null, upload_url_encrypted = null
      where id = ${job.id} and lock_token = ${token}
    `;
  } catch (error) {
    const failure = error instanceof YoutubeImportError ? error : null;
    const pause = getUploadPause(failure, job.channel_id, clock());
    if (pause) {
      await db`
        with released as (
          update youtube_radar_jobs set status = 'QUEUED', next_attempt_at = ${pause.until},
            attempts = greatest(attempts - 1, 0), lock_token = null, lock_until = null, error_message = null
          where id = ${job.id} and lock_token = ${token} returning id
        )
        insert into youtube_radar_upload_pauses (scope_key, retry_at, reason)
        select ${pause.scope}, ${pause.until}, ${pause.reason} from released
        on conflict (scope_key) do update set retry_at = excluded.retry_at, reason = excluded.reason
        where youtube_radar_upload_pauses.retry_at < excluded.retry_at
      `;
      return true;
    }
    const reconnect = failure?.code === "RECONNECT";
    const retry = reconnect || (job.attempts < 3 && (hasSession ? !["UPLOAD_EXPIRED", "UPLOAD_CHANGED"].includes(failure?.code ?? "") : !failure || failure.httpStatus >= 500));
    if (reconnect) {
      await db`
        update youtube_radar_channels set needs_reconnect = true
        where radar_id = ${queue.id} and refresh_token_encrypted = ${job.refresh_token_encrypted}
      `;
    }
    await db`
      update youtube_radar_jobs set status = ${retry ? "QUEUED" : "FAILED"}, next_attempt_at = now() + interval '1 minute',
        lock_token = null, lock_until = null, error_message = ${failure?.message ?? "Falha na conexão durante o envio. Confira o YouTube Studio se o erro persistir."}
      where id = ${job.id} and lock_token = ${token}
    `;
  }
  return true;
}

export async function runYoutubeRadarTick(options: { radarId?: string; budgetMs?: number; now?: () => Date } = {}) {
  if (!youtubeOAuthConfig()) return 0;
  const deadline = Date.now() + (options.budgetMs ?? 265_000);
  const now = options.now ?? (() => new Date());
  const rows = await getDb()`
    select c.radar_id from youtube_radar_channels c join video_queues q on q.id = c.radar_id
    where not c.needs_reconnect and c.refresh_token_encrypted <> '' and q.status not in ('ARCHIVED', 'PAUSED') and (${options.radarId ?? null}::uuid is null or c.radar_id = ${options.radarId ?? null}::uuid)
      and not exists (select 1 from youtube_radar_upload_pauses p where p.scope_key in ('project', 'channel:' || c.channel_id)
        and p.retry_at > ${now().toISOString()})
      and exists (
        select 1 from youtube_radar_jobs j where j.radar_id = c.radar_id and j.status in ('QUEUED', 'RUNNING')
          and (j.publish_now or q.status = 'ACTIVE')
      )
    order by (select max(j.started_at) from youtube_radar_jobs j where j.radar_id = c.radar_id) nulls first limit 30
  `;
  let processed = 0;
  let progress = true;
  while (progress && deadline - Date.now() >= 75_000) {
    progress = false;
    for (const row of rows) {
      const remaining = deadline - Date.now();
      if (remaining < 75_000) break;
      if (await processYoutubeRadarJob(row.radar_id, now, Boolean(options.radarId), Math.min(remaining - 5_000, 250_000))) {
        processed++;
        progress = true;
      }
    }
  }
  return processed;
}
