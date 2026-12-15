import "server-only";
import { getDb } from "@/lib/db/client";
import type { DestinationSelectionSourceValue, DestinationStatus } from "@/lib/facebook/backend/social-destination-repository";
import { parseTikTokSettings, type TikTokPostSettings } from "@/lib/tiktok/tiktok-rules";

/**
 * Destinos TikTok em social_publication_destinations (platform = 'tiktok').
 * Reaproveita a MESMA tabela, o MESMO claim/lock e as MESMAS tentativas do
 * Facebook (social-destination-repository.ts). Aqui ficam só as consultas
 * específicas do TikTok. Uso dos campos:
 *   external_account_id  = open_id da conta TikTok;
 *   external_upload_id   = publish_id devolvido pela inicialização;
 *   phase                = initialized | uploading | uploaded;
 *   transfer_state       = { uploadUrlEncrypted, chunkSize, totalChunkCount, videoSize, nextChunk, source };
 *   platform_settings    = TikTokPostSettings consentidas;
 *   consent_recorded_at  = momento do consentimento explícito.
 */

export interface TikTokDestinationInput {
  tiktokAccountRef: string;
  openId: string;
  accountName: string;
  settings: TikTokPostSettings;
  captionOverride: string | null;
}

/**
 * Define (ou remove, com `input = null`) o destino TikTok de uma
 * publicação. Remove só o que nunca chegou ao TikTok; um destino já
 * enviado/publicado é preservado. Gravar de novo (com novo consentimento)
 * reabre um destino FAILED/CANCELLED/AWAITING_USER como SCHEDULED.
 */
export async function setTikTokDestination(
  postId: string,
  userId: string,
  input: TikTokDestinationInput | null,
  selectionSource: DestinationSelectionSourceValue = "manual",
): Promise<void> {
  const db = getDb();
  const existing = await db`
    select id, external_account_id, status, request_started_at, external_upload_id from social_publication_destinations
    where post_id = ${postId} and user_id = ${userId} and platform = 'tiktok'
  `;
  for (const row of existing) {
    if (input && row.external_account_id === input.openId) continue;
    const untouched = !row.request_started_at && !row.external_upload_id;
    if (["SCHEDULED", "FAILED", "CANCELLED", "AWAITING_USER"].includes(row.status as string) && untouched) {
      await db`delete from social_publication_destinations where id = ${row.id as string} and user_id = ${userId}
        and status in ('SCHEDULED', 'FAILED', 'CANCELLED', 'AWAITING_USER') and request_started_at is null and external_upload_id is null`;
    } else if (["SCHEDULED", "FAILED", "AWAITING_USER"].includes(row.status as string)) {
      await db`update social_publication_destinations set status = 'CANCELLED', next_attempt_at = null, release_at = null, updated_at = now()
        where id = ${row.id as string} and user_id = ${userId} and status in ('SCHEDULED', 'FAILED', 'AWAITING_USER')`;
    }
  }
  if (!input) return;
  const caption = input.captionOverride && input.captionOverride.trim() ? input.captionOverride : null;
  const settings = JSON.stringify(input.settings);
  await db`
    insert into social_publication_destinations (post_id, user_id, platform, tiktok_account_ref, external_account_id, account_name,
      caption_override, selection_source, platform_settings, consent_recorded_at)
    select ${postId}, ${userId}, 'tiktok', ${input.tiktokAccountRef}, ${input.openId}, ${input.accountName},
      ${caption}, ${selectionSource}, ${settings}::jsonb, now()
    where exists (select 1 from instagram_posts p where p.id = ${postId} and p.user_id = ${userId})
    on conflict (post_id, platform, external_account_id) do update set
      caption_override = excluded.caption_override,
      tiktok_account_ref = excluded.tiktok_account_ref,
      account_name = excluded.account_name,
      selection_source = excluded.selection_source,
      -- Configurações e consentimento só mudam enquanto nada foi enviado.
      platform_settings = case when social_publication_destinations.status in ('SCHEDULED', 'FAILED', 'CANCELLED', 'AWAITING_USER')
        then excluded.platform_settings else social_publication_destinations.platform_settings end,
      consent_recorded_at = case when social_publication_destinations.status in ('SCHEDULED', 'FAILED', 'CANCELLED', 'AWAITING_USER')
        then excluded.consent_recorded_at else social_publication_destinations.consent_recorded_at end,
      last_error_sanitized = case when social_publication_destinations.status in ('FAILED', 'CANCELLED', 'AWAITING_USER') then null else social_publication_destinations.last_error_sanitized end,
      last_error_reason = case when social_publication_destinations.status in ('FAILED', 'CANCELLED', 'AWAITING_USER') then null else social_publication_destinations.last_error_reason end,
      external_upload_id = case when social_publication_destinations.status in ('FAILED', 'CANCELLED') then null else social_publication_destinations.external_upload_id end,
      phase = case when social_publication_destinations.status in ('FAILED', 'CANCELLED') then null else social_publication_destinations.phase end,
      transfer_state = case when social_publication_destinations.status in ('FAILED', 'CANCELLED') then null else social_publication_destinations.transfer_state end,
      status = case when social_publication_destinations.status in ('FAILED', 'CANCELLED', 'AWAITING_USER') then 'SCHEDULED' else social_publication_destinations.status end,
      attempts_count = case when social_publication_destinations.status in ('FAILED', 'CANCELLED', 'AWAITING_USER') then 0 else social_publication_destinations.attempts_count end,
      next_attempt_at = case when social_publication_destinations.status in ('FAILED', 'CANCELLED', 'AWAITING_USER') then null else social_publication_destinations.next_attempt_at end,
      updated_at = now()
    where social_publication_destinations.user_id = excluded.user_id
  `;
}

/**
 * "Revisar e confirmar" de um destino AWAITING_USER (ou FAILED por
 * privacidade): grava as novas configurações + consentimento e libera o
 * destino para o agendador. Só destinos do próprio usuário.
 */
export async function confirmTikTokDestination(
  destinationId: string,
  userId: string,
  input: { settings: TikTokPostSettings; captionOverride: string | null; releaseNow: boolean },
): Promise<boolean> {
  const db = getDb();
  const caption = input.captionOverride && input.captionOverride.trim() ? input.captionOverride : null;
  const rows = await db`
    update social_publication_destinations set
      platform_settings = ${JSON.stringify(input.settings)}::jsonb,
      consent_recorded_at = now(),
      caption_override = ${caption},
      status = 'SCHEDULED',
      attempts_count = 0,
      last_error_sanitized = null, last_error_reason = null,
      -- Envio que o TikTok recusou recomeça do zero; resultado desconhecido nunca chega aqui.
      external_upload_id = case when status = 'FAILED' then null else external_upload_id end,
      phase = case when status = 'FAILED' then null else phase end,
      transfer_state = case when status = 'FAILED' then null else transfer_state end,
      next_attempt_at = null,
      release_at = case when ${input.releaseNow} then now() else release_at end,
      updated_at = now()
    where id = ${destinationId} and user_id = ${userId} and platform = 'tiktok'
      and status in ('AWAITING_USER', 'FAILED', 'SCHEDULED')
      and exists (select 1 from instagram_posts p where p.id = post_id and p.user_id = ${userId} and p.status <> 'CANCELLED')
    returning id
  `;
  return rows.length > 0;
}

export interface TikTokTransferState {
  source: "FILE_UPLOAD" | "PULL_FROM_URL";
  uploadUrlEncrypted?: string | null;
  uploadUrlIssuedAt?: string | null;
  chunkSize?: number;
  totalChunkCount?: number;
  videoSize?: number;
  nextChunk?: number;
  contentType?: string;
}

export interface TikTokDestinationForPublish {
  id: string;
  postId: string;
  userId: string;
  status: DestinationStatus;
  phase: string | null;
  publishId: string | null;
  requestStartedAt: Date | null;
  transferState: TikTokTransferState | null;
  accountRef: string | null;
  openId: string;
  accountOpenId: string | null;
  accountStatus: string | null;
  accountUsername: string | null;
  settings: TikTokPostSettings | null;
  consentRecordedAt: Date | null;
  caption: string;
  postType: "image" | "carousel" | "reels" | "story";
  video: { mediaId: string; storageUrl: string; fileSizeBytes: number | null; width: number | null; height: number | null; durationSeconds: number | null } | null;
  hasNonVideoItems: boolean;
  itemsCount: number;
}

function parseJson(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return value as Record<string, unknown>;
}

/** Tudo que a publicação no TikTok precisa. Conta juntada pelo MESMO user_id (nunca a de outro usuário). */
export async function getTikTokDestinationForPublish(destinationId: string, userId: string): Promise<TikTokDestinationForPublish | null> {
  const db = getDb();
  const rows = await db`
    select d.id, d.post_id, d.user_id, d.status, d.phase, d.external_upload_id, d.request_started_at, d.transfer_state,
      d.tiktok_account_ref, d.external_account_id, d.platform_settings, d.consent_recorded_at, d.caption_override,
      ta.open_id as ta_open_id, ta.status as ta_status, ta.username as ta_username,
      p.caption, p.post_type,
      pi.media_id, m.storage_url, m.media_type, m.file_size_bytes, m.width, m.height, m.duration_seconds
    from social_publication_destinations d
    join instagram_posts p on p.id = d.post_id and p.user_id = d.user_id
    left join tiktok_accounts ta on ta.id = d.tiktok_account_ref and ta.user_id = d.user_id
    left join instagram_post_items pi on pi.post_id = p.id
    left join instagram_media m on m.id = pi.media_id and m.user_id = p.user_id
    where d.id = ${destinationId} and d.user_id = ${userId} and d.platform = 'tiktok'
    order by pi.position asc
  `;
  const first = rows[0];
  if (!first) return null;
  const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));
  const override = (first.caption_override as string | null) ?? null;
  const videoRow = rows.find((row) => row.media_type === "video" && row.storage_url);
  const transfer = parseJson(first.transfer_state) as TikTokTransferState | null;
  return {
    id: first.id as string,
    postId: first.post_id as string,
    userId: first.user_id as string,
    status: first.status as DestinationStatus,
    phase: (first.phase as string | null) ?? null,
    publishId: (first.external_upload_id as string | null) ?? null,
    requestStartedAt: first.request_started_at ? new Date(first.request_started_at as string) : null,
    transferState: transfer,
    accountRef: (first.tiktok_account_ref as string | null) ?? null,
    openId: first.external_account_id as string,
    accountOpenId: (first.ta_open_id as string | null) ?? null,
    accountStatus: (first.ta_status as string | null) ?? null,
    accountUsername: (first.ta_username as string | null) ?? null,
    settings: parseTikTokSettings(parseJson(first.platform_settings)),
    consentRecordedAt: first.consent_recorded_at ? new Date(first.consent_recorded_at as string) : null,
    caption: override && override.trim() ? override : ((first.caption as string) ?? ""),
    postType: first.post_type as TikTokDestinationForPublish["postType"],
    video: videoRow
      ? {
          mediaId: videoRow.media_id as string,
          storageUrl: videoRow.storage_url as string,
          fileSizeBytes: num(videoRow.file_size_bytes),
          width: num(videoRow.width),
          height: num(videoRow.height),
          durationSeconds: num(videoRow.duration_seconds),
        }
      : null,
    hasNonVideoItems: rows.some((row) => row.media_id && row.media_type !== "video"),
    itemsCount: rows.filter((row) => row.media_id).length,
  };
}

/** Salva publish_id/fase/estado da transferência (exige o lock). */
export async function saveTikTokProgress(
  id: string,
  lockToken: string,
  patch: { publishId?: string | null; phase?: string | null; transferState?: TikTokTransferState | null },
): Promise<void> {
  const db = getDb();
  const transfer = patch.transferState === undefined ? undefined : patch.transferState ? JSON.stringify(patch.transferState) : null;
  await db`
    update social_publication_destinations set
      external_upload_id = case when ${patch.publishId !== undefined} then ${patch.publishId ?? null} else external_upload_id end,
      phase = case when ${patch.phase !== undefined} then ${patch.phase ?? null} else phase end,
      transfer_state = case when ${transfer !== undefined} then ${transfer ?? null}::jsonb else transfer_state end,
      updated_at = now()
    where id = ${id} and processing_lock_token = ${lockToken}
  `;
}

/** Status terminal específico do TikTok (SENT_TO_INBOX) ou espera por confirmação (AWAITING_USER). */
export async function markTikTokDestinationStatus(
  id: string,
  lockToken: string,
  status: "SENT_TO_INBOX" | "AWAITING_USER",
  message: string | null,
  reason: string | null,
): Promise<boolean> {
  const db = getDb();
  const rows = await db`
    update social_publication_destinations
    set status = ${status}, last_error_sanitized = ${message}, last_error_reason = ${reason},
        request_started_at = null, next_attempt_at = null, release_at = null,
        published_at = case when ${status} = 'SENT_TO_INBOX' then now() else published_at end,
        transfer_state = case when ${status} = 'SENT_TO_INBOX' then null else transfer_state end,
        processing_lock_token = null, processing_lock_expires_at = null, updated_at = now()
    where id = ${id} and processing_lock_token = ${lockToken}
    returning id
  `;
  return rows.length > 0;
}

/**
 * Webhook do TikTok: antecipa a próxima consulta de status de um destino
 * em processamento. NUNCA marca resultado — quem confirma é o status/fetch.
 */
export async function expediteTikTokStatusCheck(publishId: string, openId: string | null): Promise<number> {
  const db = getDb();
  const rows = await db`
    update social_publication_destinations set next_attempt_at = now(), updated_at = now()
    where platform = 'tiktok' and external_upload_id = ${publishId} and status = 'PROCESSING'
      and (${openId}::text is null or external_account_id = ${openId})
    returning id
  `;
  return rows.length;
}

/** Destinos TikTok ainda pendentes de uma conta (para avisar ao desconectar). */
export async function countPendingTikTokDestinations(accountId: string, userId: string): Promise<number> {
  const db = getDb();
  const rows = await db`
    select count(*)::int as total from social_publication_destinations
    where tiktok_account_ref = ${accountId} and user_id = ${userId} and status in ('SCHEDULED', 'PROCESSING', 'AWAITING_USER')
  `;
  return Number(rows[0]?.total ?? 0);
}
