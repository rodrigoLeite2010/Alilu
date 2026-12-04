// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestDb, seedUserWithAccount, type TestDb } from "../helpers/pglite-db";
import { mutateYoutubeRadar, runYoutubeRadarTick, saveYoutubeRadarChannel, youtubeRadarDashboard } from "@/lib/youtube-radar/backend/service";
import { YoutubeImportError } from "@/lib/youtube-import/backend/errors";
import { getUploadPause } from "@/lib/youtube-radar/backend/upload-pause";

let db: TestDb;
vi.mock("@/lib/db/client", () => ({ getDb: () => db.sql }));
const { upload, transfer, download, metadata } = vi.hoisted(() => ({ upload: vi.fn(), transfer: vi.fn(), download: vi.fn(), metadata: vi.fn() }));
vi.mock("@/lib/youtube-radar/backend/google", () => ({
  youtubeOAuthConfig: () => ({}), refreshYoutubeAccess: async () => "access",
  startYoutubeUpload: upload, transferYoutubeVideo: transfer,
}));
vi.mock("@/lib/youtube-import/backend/download-service", () => ({
  downloadYoutubeVideo: download,
}));
vi.mock("@/lib/youtube-import/backend/youtube-api", () => ({ fetchYoutubeMetadata: metadata }));

beforeEach(async () => {
  db = await createTestDb();
  vi.stubEnv("INSTAGRAM_TOKEN_ENCRYPTION_KEY", Buffer.alloc(32).toString("base64"));
  upload.mockResolvedValue("https://www.googleapis.com/upload/youtube/v3/videos?upload_id=123");
  transfer.mockResolvedValue({ id: "jNQXAC9IVRw", visibility: "private" });
  metadata.mockResolvedValue({ title: "Meu vídeo" });
  download.mockImplementation(async () => new Response(Uint8Array.from([1, 2, 3]), { headers: { "Content-Type": "video/mp4" } }));
}, 60_000);

async function seedBatch(suffix: string) {
  const { userId, accountId } = await seedUserWithAccount(db, suffix);
  const [radar] = await db.sql`
    insert into video_queues (user_id, instagram_account_id, name, category, theme, kind,
      window_start, window_end, publish_times, rights_confirmed_at)
    values (${userId}, ${accountId}, 'Radar', 'games', 'gta-6', 'INSTAGRAM_RADAR', '09:00', '22:00', '{09:00}', now()) returning id
  `;
  const radarId = radar.id as string;
  await saveYoutubeRadarChannel(userId, radarId, { id: `UC-${suffix}`, title: "Canal", refreshToken: "token" });
  return { userId, radarId };
}

it("corta um vídeo longo em partes, pausa o lote por limite do canal e retoma sem duplicar a primeira parte", async () => {
  const { userId, radarId } = await seedBatch("1");
  metadata.mockResolvedValue({ title: "Vídeo longo", durationSeconds: 1967 });
  const add = { action: "add", authorized: true, madeForKids: false, visibility: "public", links: "https://youtu.be/72bgXVqYHu8", splitLongVideo: true };
  await mutateYoutubeRadar(userId, radarId, add);
  await mutateYoutubeRadar(userId, radarId, { action: "publish_all", confirmed: true });
  upload.mockResolvedValueOnce("https://www.googleapis.com/upload/youtube/v3/videos?upload_id=part-1");
  upload.mockRejectedValueOnce(new YoutubeImportError("Limite diário do canal.", "UPLOAD_CHANNEL_LIMIT", 429));

  const now = new Date();
  expect(await runYoutubeRadarTick({ radarId, now: () => now })).toBe(2);
  const paused = await youtubeRadarDashboard(userId, radarId);
  expect(paused.uploadPause).toEqual({ until: new Date(now.getTime() + 86_400_000).toISOString(), reason: "Limite diário do canal." });
  expect(paused.jobs.map((job) => [job.partNumber, job.partCount, job.status])).toEqual([[1, 2, "PUBLISHED"], [2, 2, "QUEUED"]]);
  expect(await runYoutubeRadarTick({ radarId, now: () => new Date(now.getTime() + 60_000) })).toBe(0);
  expect(await runYoutubeRadarTick({ radarId, now: () => new Date(now.getTime() + 86_400_001) })).toBe(1);
  expect((await youtubeRadarDashboard(userId, radarId)).jobs.map((job) => job.status)).toEqual(["PUBLISHED", "PUBLISHED"]);
  expect(download.mock.calls.map((call) => call[3])).toEqual([{ start: 0, end: 1800 }, { start: 1800, end: 1967 }, { start: 1800, end: 1967 }]);
  expect(upload.mock.calls.map(([args]) => args.title)).toEqual(["Vídeo longo (Parte 1/2)", "Vídeo longo (Parte 2/2)", "Vídeo longo (Parte 2/2)"]);
  expect(transfer).toHaveBeenCalledTimes(2);
  expect(await mutateYoutubeRadar(userId, radarId, add)).toMatchObject({ added: 0 });
}, 60_000);

it("pausa todos os canais por cota do projeto e usa a próxima meia-noite do Pacífico", async () => {
  const first = await seedBatch("1");
  const second = await seedBatch("2");
  for (const { userId, radarId } of [first, second]) {
    await mutateYoutubeRadar(userId, radarId, { action: "add", authorized: true, madeForKids: false, visibility: "private", links: "https://youtu.be/72bgXVqYHu8" });
    await mutateYoutubeRadar(userId, radarId, { action: "publish_all", confirmed: true });
  }
  const quota = new YoutubeImportError("Limite do projeto.", "UPLOAD_PROJECT_QUOTA", 429);
  expect(getUploadPause(quota, "UC-1", new Date("2026-07-01T20:00:00Z"))).toMatchObject({ scope: "project", until: "2026-07-02T07:00:00.000Z" });
  upload.mockRejectedValueOnce(quota);
  const now = new Date();
  expect(await runYoutubeRadarTick({ radarId: first.radarId, now: () => now })).toBe(1);
  expect(await runYoutubeRadarTick({ radarId: second.radarId, now: () => now })).toBe(0);
  expect(download).toHaveBeenCalledTimes(1);
  expect((await youtubeRadarDashboard(second.userId, second.radarId)).uploadPause?.reason).toBe(quota.message);
}, 60_000);
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  await db?.close();
});

it("protege o canal, exige revisão e envia o lote como upload privado apenas uma vez", async () => {
  const { userId, accountId } = await seedUserWithAccount(db);
  const other = await seedUserWithAccount(db, "2");
  const [radar] = await db.sql`
    insert into video_queues (user_id, instagram_account_id, name, category, theme, kind,
      window_start, window_end, publish_times, rights_confirmed_at, missing_caption_policy)
    values (${userId}, ${accountId}, 'Meu Radar', 'games', 'gta-6', 'INSTAGRAM_RADAR',
      '09:00', '22:00', '{09:00}', now(), 'REVIEW') returning id
  `;
  const radarId = radar.id as string;
  await saveYoutubeRadarChannel(userId, radarId, { id: "UC-example", title: "Meu canal", refreshToken: "refresh" });
  await expect(saveYoutubeRadarChannel(userId, radarId, { id: "UC-other", title: "Outro", refreshToken: "other" })).rejects.toMatchObject({ code: "WRONG_CHANNEL" });
  await expect(youtubeRadarDashboard(other.userId, radarId)).rejects.toBeDefined();
  const disconnect = { action: "disconnect", confirmed: true, channelId: "UC-example" };
  await expect(mutateYoutubeRadar(other.userId, radarId, disconnect)).rejects.toBeDefined();
  await expect(mutateYoutubeRadar(userId, radarId, { ...disconnect, channelId: "UC-stale" })).rejects.toMatchObject({ code: "CHANNEL_CHANGED" });
  await mutateYoutubeRadar(userId, radarId, disconnect);
  expect((await youtubeRadarDashboard(userId, radarId)).channel).toMatchObject({ disconnected: true });
  await saveYoutubeRadarChannel(userId, radarId, { id: "UC-other", title: "Outro", refreshToken: "other" });
  const add = {
    action: "add", authorized: true, madeForKids: false, visibility: "private",
    links: "https://youtu.be/dQw4w9WgXcQ\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ",
  };
  await expect(mutateYoutubeRadar(userId, radarId, add)).resolves.toEqual({ added: 1, queued: 0 });
  await expect(mutateYoutubeRadar(userId, radarId, add)).resolves.toEqual({ added: 0, queued: 0 });
  const [job] = (await youtubeRadarDashboard(userId, radarId)).jobs;
  await expect(mutateYoutubeRadar(userId, radarId, { action: "publish_all", confirmed: true })).resolves.toMatchObject({ queued: 0 });
  await mutateYoutubeRadar(userId, radarId, { action: "caption", itemId: job.id, caption: "Legenda revisada" });
  await expect(mutateYoutubeRadar(userId, radarId, { action: "publish_all", confirmed: true })).resolves.toMatchObject({ queued: 1 });

  const concurrent = await Promise.all([runYoutubeRadarTick({ radarId }), runYoutubeRadarTick({ radarId })]);
  expect(concurrent.reduce((sum, count) => sum + count, 0)).toBe(1);
  expect(upload).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ description: "Legenda revisada", visibility: "private", madeForKids: false }));
  expect(transfer).toHaveBeenCalledTimes(1);
  expect((await youtubeRadarDashboard(userId, radarId)).jobs[0]).toMatchObject({ status: "PUBLISHED", publishedVideoId: "jNQXAC9IVRw", publishedVisibility: "private" });

  await db.sql`
    update video_queues set status = 'ACTIVE', timezone = 'UTC', posts_per_day = 1, missing_caption_policy = 'DEFAULT' where id = ${radarId}
  `;
  await mutateYoutubeRadar(userId, radarId, { ...add, links: "https://youtu.be/lQIUMlO2Qic https://youtu.be/7URQqxnTVfM" });
  const tomorrow = new Date(Date.now() + 86_400_000);
  tomorrow.setUTCHours(9, 2, 0, 0);
  expect(await runYoutubeRadarTick({ now: () => tomorrow })).toBe(1);
  expect((await youtubeRadarDashboard(userId, radarId)).jobs.map((item) => item.status)).toEqual(["PUBLISHED", "PUBLISHED", "QUEUED"]);
  await mutateYoutubeRadar(userId, radarId, { ...disconnect, channelId: "UC-other" });
  expect((await youtubeRadarDashboard(userId, radarId)).jobs.map((item) => item.status)).toEqual(["PUBLISHED", "PUBLISHED", "QUEUED"]);
  await expect(saveYoutubeRadarChannel(userId, radarId, { id: "UC-example", title: "Meu canal", refreshToken: "refresh" })).rejects.toMatchObject({ code: "WRONG_CHANNEL" });
}, 60_000);
