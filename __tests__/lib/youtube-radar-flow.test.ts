// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestDb, seedUserWithAccount, type TestDb } from "../helpers/pglite-db";
import { mutateYoutubeRadar, runYoutubeRadarTick, saveYoutubeRadarChannel, youtubeRadarDashboard } from "@/lib/youtube-radar/backend/service";

let db: TestDb;
vi.mock("@/lib/db/client", () => ({ getDb: () => db.sql }));
const { upload, transfer } = vi.hoisted(() => ({ upload: vi.fn(), transfer: vi.fn() }));
vi.mock("@/lib/youtube-radar/backend/google", () => ({
  youtubeOAuthConfig: () => ({}), refreshYoutubeAccess: async () => "access",
  startYoutubeUpload: upload, transferYoutubeVideo: transfer,
}));
vi.mock("@/lib/youtube-import/backend/download-service", () => ({
  downloadYoutubeVideo: async () => new Response(Uint8Array.from([1, 2, 3]), { headers: { "Content-Type": "video/mp4" } }),
}));
vi.mock("@/lib/youtube-import/backend/youtube-api", () => ({ fetchYoutubeMetadata: async () => ({ title: "Meu vídeo" }) }));

beforeEach(async () => {
  db = await createTestDb();
  vi.stubEnv("INSTAGRAM_TOKEN_ENCRYPTION_KEY", Buffer.alloc(32).toString("base64"));
  upload.mockResolvedValue("https://www.googleapis.com/upload/youtube/v3/videos?upload_id=123");
  transfer.mockResolvedValue({ id: "jNQXAC9IVRw", visibility: "private" });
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
