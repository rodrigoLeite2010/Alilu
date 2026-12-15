// @vitest-environment node
//
// Integração com o TikTok ponta a ponta contra um Postgres REAL em memória
// (PGlite, mesmas migrações de produção — inclusive a 0064). Só a API do
// TikTok, a API da Meta, a leitura do vídeo no Blob e a cifra dos tokens são
// simuladas: nenhuma publicação real é feita.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, seedUserWithAccount, type TestDb } from "../helpers/pglite-db";

let db: TestDb;
vi.mock("@/lib/db/client", () => ({
  getDb: () => db.sql,
  assertDatabaseConfigured: () => undefined,
}));
vi.mock("@/lib/instagram/backend/encryption", () => ({
  decryptSecret: (value: string) => value.replace(/^enc:/, ""),
  encryptSecret: (value: string) => `enc:${value}`,
}));

const tt = {
  exchangeTikTokCode: vi.fn(),
  refreshTikTokToken: vi.fn(),
  revokeTikTokToken: vi.fn(),
  getTikTokUserInfo: vi.fn(),
  queryTikTokCreatorInfo: vi.fn(),
  initTikTokDirectPost: vi.fn(),
  initTikTokInboxUpload: vi.fn(),
  uploadTikTokChunk: vi.fn(),
  fetchTikTokPublishStatus: vi.fn(),
};
vi.mock("@/lib/tiktok/backend/tiktok-api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/tiktok/backend/tiktok-api-client")>();
  return {
    ...actual,
    ...Object.fromEntries(Object.keys(tt).map((key) => [key, (...args: unknown[]) => (tt as Record<string, (...a: unknown[]) => unknown>)[key](...args)])),
  };
});
const media = { inspectTikTokVideo: vi.fn(), readBlobRange: vi.fn() };
vi.mock("@/lib/tiktok/backend/tiktok-media", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/tiktok/backend/tiktok-media")>();
  return {
    ...actual,
    inspectTikTokVideo: (...args: unknown[]) => media.inspectTikTokVideo(...args),
    readBlobRange: (...args: unknown[]) => media.readBlobRange(...args),
  };
});

const ig = {
  createReelMediaContainer: vi.fn(),
  getMediaContainerStatus: vi.fn(),
  publishMediaContainer: vi.fn(),
};
vi.mock("@/lib/instagram/backend/meta-graph-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/instagram/backend/meta-graph-client")>();
  return {
    ...actual,
    createReelMediaContainer: (...args: unknown[]) => ig.createReelMediaContainer(...args),
    getMediaContainerStatus: (...args: unknown[]) => ig.getMediaContainerStatus(...args),
    publishMediaContainer: (...args: unknown[]) => ig.publishMediaContainer(...args),
  };
});
vi.mock("@/lib/facebook/backend/facebook-media", () => ({
  prepareFacebookImageUrl: async ({ storageUrl }: { storageUrl: string }) => storageUrl,
  assertReelCompatible: async () => undefined,
}));

process.env.INSTAGRAM_OAUTH_STATE_SECRET = "segredo-de-teste-com-tamanho-suficiente-123";

const { TikTokApiError } = await import("@/lib/tiktok/backend/tiktok-api-client");
const repo = await import("@/lib/instagram/backend/instagram-post-repository");
const igScheduler = await import("@/lib/instagram/backend/instagram-scheduler");
const oauth = await import("@/lib/tiktok/backend/tiktok-oauth-service");
const accounts = await import("@/lib/tiktok/backend/tiktok-account-repository");
const destService = await import("@/lib/tiktok/backend/tiktok-destinations-service");
const publish = await import("@/lib/tiktok/backend/tiktok-publish-service");
const scheduler = await import("@/lib/social/backend/destination-scheduler");
const webhook = await import("@/lib/tiktok/backend/tiktok-webhook");
const socialDest = await import("@/lib/facebook/backend/social-destinations-service");
const destRepo = await import("@/lib/facebook/backend/social-destination-repository");
const { EMPTY_TIKTOK_SETTINGS } = await import("@/lib/tiktok/tiktok-rules");
type Settings = import("@/lib/tiktok/tiktok-rules").TikTokPostSettings;

type Seed = Awaited<ReturnType<typeof seedUserWithAccount>>;
const ALL_SCOPES = ["user.info.basic", "video.publish", "video.upload"];

const creator = {
  username: "alilu.curiosidades",
  nickname: "Alilu Curiosidades",
  avatarUrl: null,
  privacyLevelOptions: ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"],
  commentDisabled: false,
  duetDisabled: false,
  stitchDisabled: false,
  maxVideoPostDurationSec: 600,
};

const directPrivate: Settings = { ...EMPTY_TIKTOK_SETTINGS, mode: "direct", privacyLevel: "SELF_ONLY", allowComment: true };
const inbox: Settings = { ...EMPTY_TIKTOK_SETTINGS, mode: "inbox" as const };

function enableTikTok() {
  process.env.TIKTOK_ENABLED = "true";
  process.env.TIKTOK_CLIENT_KEY = "client-key";
  process.env.TIKTOK_CLIENT_SECRET = "client-secret";
  process.env.TIKTOK_REDIRECT_URI = "https://alilu.com.br/api/tiktok/oauth/callback";
  delete process.env.TIKTOK_APP_AUDITED;
  delete process.env.TIKTOK_PULL_FROM_URL_PREFIXES;
  delete process.env.TIKTOK_ALLOWED_EMAILS;
}

async function seedTikTok(seed: Seed, overrides: { openId?: string; scopes?: string[]; expiresInMs?: number } = {}) {
  return accounts.upsertTikTokAccount({
    userId: seed.userId,
    openId: overrides.openId ?? "open-1",
    unionId: null,
    displayName: "Alilu Curiosidades",
    username: "alilu.curiosidades",
    avatarUrl: null,
    accessTokenEncrypted: "enc:access-1",
    accessTokenExpiresAt: new Date(Date.now() + (overrides.expiresInMs ?? 24 * 3600_000)),
    refreshTokenEncrypted: "enc:refresh-1",
    refreshTokenExpiresAt: new Date(Date.now() + 365 * 24 * 3600_000),
    scopes: overrides.scopes ?? ALL_SCOPES,
  });
}

async function makeReel(seed: Seed, options: { publishToInstagram?: boolean; due?: boolean } = {}) {
  const postId = await repo.createDraftReelPost({
    userId: seed.userId,
    instagramAccountId: seed.accountId,
    caption: "Legenda principal #curiosidades",
    scheduledAtUtc: new Date(Date.now() + 60_000),
    timezone: "America/Sao_Paulo",
    publishToInstagram: options.publishToInstagram ?? false,
    mediaId: seed.videoId,
  });
  if (options.due !== false) {
    await db.sql`update instagram_posts set scheduled_at_utc = now() - interval '1 second' where id = ${postId}`;
  }
  return postId;
}

async function addTikTok(postId: string, seed: Seed, accountId: string, settings = directPrivate, caption: string | null = null) {
  const resolved = await destService.resolveTikTokDestination(
    seed.userId,
    { accountId, caption, settings },
    { postType: "reels", hasVideo: true, mainCaption: "Legenda principal #curiosidades" },
  );
  await destService.applyTikTokDestination(postId, seed.userId, resolved);
  const [dest] = await db.sql`select * from social_publication_destinations where post_id = ${postId} and platform = 'tiktok'`;
  return dest.id as string;
}

const readDest = async (id: string) => (await db.sql`select * from social_publication_destinations where id = ${id}`)[0];
const readPost = async (id: string) => (await db.sql`select * from instagram_posts where id = ${id}`)[0];

function smallVideo(sizeBytes = 3_000_000) {
  media.inspectTikTokVideo.mockResolvedValue({ probe: null, sizeBytes, contentType: "video/mp4" });
  media.readBlobRange.mockImplementation(async (_url: string, start: number, end: number) => new Uint8Array(end - start + 1));
}

beforeEach(async () => {
  db = await createTestDb();
  enableTikTok();
  for (const fn of [...Object.values(tt), ...Object.values(media), ...Object.values(ig)]) fn.mockReset();
  tt.queryTikTokCreatorInfo.mockResolvedValue(creator);
  tt.revokeTikTokToken.mockResolvedValue(undefined);
  tt.uploadTikTokChunk.mockResolvedValue(undefined);
  smallVideo();
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await db.close();
});

describe("conexão da conta (OAuth)", () => {
  async function startAndGetState(userId: string) {
    const url = new URL(await oauth.startTikTokConnect(userId, "https://alilu.com.br/api/tiktok/oauth/start", "/instagram/reels"));
    expect(url.origin + url.pathname).toBe("https://www.tiktok.com/v2/auth/authorize/");
    expect(url.searchParams.get("scope")).toBe("user.info.basic,video.publish,video.upload");
    expect(url.searchParams.get("redirect_uri")).toBe("https://alilu.com.br/api/tiktok/oauth/callback");
    return url.searchParams.get("state") as string;
  }

  it("conecta com state de uso único e guarda os tokens só cifrados", async () => {
    const seed = await seedUserWithAccount(db);
    const state = await startAndGetState(seed.userId);
    tt.exchangeTikTokCode.mockResolvedValue({
      openId: "open-1",
      scopes: ALL_SCOPES,
      accessToken: "access-xyz",
      accessTokenExpiresAt: new Date(Date.now() + 86_400_000),
      refreshToken: "refresh-xyz",
      refreshTokenExpiresAt: new Date(Date.now() + 365 * 86_400_000),
    });
    tt.getTikTokUserInfo.mockResolvedValue({ openId: "open-1", unionId: "u-1", displayName: "Alilu Curiosidades", avatarUrl: null });

    const result = await oauth.handleTikTokCallback({ userId: seed.userId, state, code: "code-1", error: null, requestUrl: "https://alilu.com.br/x" });
    expect(result.returnTo).toBe("/instagram/reels");
    expect(result.missingScopes).toEqual([]);
    const [row] = await db.sql`select * from tiktok_accounts where id = ${result.accountId}`;
    expect(row.access_token_encrypted).toBe("enc:access-xyz");
    expect(row.refresh_token_encrypted).toBe("enc:refresh-xyz");
    expect(row.username).toBe("alilu.curiosidades");

    // Reusar o mesmo state (replay) é rejeitado.
    await expect(
      oauth.handleTikTokCallback({ userId: seed.userId, state, code: "code-1", error: null, requestUrl: "https://alilu.com.br/x" }),
    ).rejects.toMatchObject({ code: "tiktok-tentativa-expirada" });
    // A listagem para a tela nunca leva token.
    const listed = await accounts.listTikTokAccountsForUser(seed.userId);
    expect(JSON.stringify(listed)).not.toContain("access-xyz");
  });

  it("state de outro usuário é rejeitado (CSRF / isolamento)", async () => {
    const a = await seedUserWithAccount(db, "a");
    const b = await seedUserWithAccount(db, "b");
    const state = await startAndGetState(a.userId);
    await expect(
      oauth.handleTikTokCallback({ userId: b.userId, state, code: "c", error: null, requestUrl: "https://alilu.com.br/x" }),
    ).rejects.toMatchObject({ code: "tiktok-tentativa-expirada" });
    expect(tt.exchangeTikTokCode).not.toHaveBeenCalled();
  });

  it("sem escopo de publicação nada é salvo e o token é revogado", async () => {
    const seed = await seedUserWithAccount(db);
    const state = await startAndGetState(seed.userId);
    tt.exchangeTikTokCode.mockResolvedValue({
      openId: "open-1",
      scopes: ["user.info.basic"],
      accessToken: "a",
      accessTokenExpiresAt: new Date(Date.now() + 86_400_000),
      refreshToken: "r",
      refreshTokenExpiresAt: new Date(Date.now() + 86_400_000),
    });
    await expect(
      oauth.handleTikTokCallback({ userId: seed.userId, state, code: "c", error: null, requestUrl: "https://alilu.com.br/x" }),
    ).rejects.toMatchObject({ code: "tiktok-permissoes-ausentes" });
    expect(tt.revokeTikTokToken).toHaveBeenCalled();
    expect(await db.sql`select * from tiktok_accounts`).toHaveLength(0);
  });

  it("renova o token vencendo e persiste o NOVO refresh token", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed, { expiresInMs: 60_000 });
    tt.refreshTikTokToken.mockResolvedValue({
      openId: "open-1",
      scopes: ALL_SCOPES,
      accessToken: "access-2",
      accessTokenExpiresAt: new Date(Date.now() + 86_400_000),
      refreshToken: "refresh-2",
      refreshTokenExpiresAt: new Date(Date.now() + 365 * 86_400_000),
    });
    const token = await oauth.getValidTikTokAccessToken(accountId, seed.userId);
    expect(token.accessToken).toBe("access-2");
    expect(tt.refreshTikTokToken).toHaveBeenCalledWith(expect.objectContaining({ refreshToken: "refresh-1" }), expect.any(Date));
    const [row] = await db.sql`select * from tiktok_accounts where id = ${accountId}`;
    expect(row.refresh_token_encrypted).toBe("enc:refresh-2");
  });

  it("refresh recusado marca a conta como 'precisa reconectar'", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed, { expiresInMs: 60_000 });
    tt.refreshTikTokToken.mockRejectedValue(new TikTokApiError("invalid", "invalid_grant", 400));
    await expect(oauth.getValidTikTokAccessToken(accountId, seed.userId)).rejects.toBeInstanceOf(oauth.TikTokAccountUnavailableError);
    const [row] = await db.sql`select status from tiktok_accounts where id = ${accountId}`;
    expect(row.status).toBe("needs_reconnect");
  });

  it("desconectar revoga e apaga os tokens; reconectar reaproveita a mesma conta", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    expect(await oauth.disconnectTikTokAccount(accountId, seed.userId)).toBe(true);
    const [row] = await db.sql`select * from tiktok_accounts where id = ${accountId}`;
    expect(row.status).toBe("revoked");
    expect(row.access_token_encrypted).toBeNull();
    const again = await seedTikTok(seed);
    expect(again).toBe(accountId);
    const [after] = await db.sql`select status from tiktok_accounts where id = ${accountId}`;
    expect(after.status).toBe("connected");
  });
});

describe("destino TikTok na publicação", () => {
  it("valida consentimento e configurações do corpo da requisição", () => {
    const accountId = "11111111-1111-4111-8111-111111111111";
    expect(destService.readTikTokDestination(undefined)).toEqual({ value: undefined });
    expect(destService.readTikTokDestination({ accountId, settings: directPrivate, consent: false })).toHaveProperty("error");
    expect(destService.readTikTokDestination({ accountId, settings: { ...directPrivate, privacyLevel: null }, consent: true })).toHaveProperty("error");
    expect(destService.readTikTokDestination({ accountId, settings: directPrivate, consent: true, caption: "x".repeat(2201) })).toHaveProperty("error");
    expect(destService.readTikTokDestination({ accountId, settings: directPrivate, consent: true })).toEqual({
      value: { accountId, caption: null, settings: directPrivate },
    });
  });

  it("app sem auditoria só aceita Direct Post privado", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    await expect(
      destService.resolveTikTokDestination(
        seed.userId,
        { accountId, caption: null, settings: { ...directPrivate, privacyLevel: "PUBLIC_TO_EVERYONE" } },
        { postType: "reels", hasVideo: true, mainCaption: "x" },
      ),
    ).rejects.toThrow(/privadas/);
  });

  it("não aceita conta de outro usuário nem post que não seja vídeo", async () => {
    const a = await seedUserWithAccount(db, "a");
    const b = await seedUserWithAccount(db, "b");
    const accountOfB = await seedTikTok(b);
    await expect(
      destService.resolveTikTokDestination(a.userId, { accountId: accountOfB, caption: null, settings: directPrivate }, { postType: "reels", hasVideo: true, mainCaption: "x" }),
    ).rejects.toThrow(/não foi encontrada/);
    await expect(
      destService.resolveTikTokDestination(b.userId, { accountId: accountOfB, caption: null, settings: directPrivate }, { postType: "image", hasVideo: false, mainCaption: "x" }),
    ).rejects.toThrow(/somente vídeos/);
  });

  it("flag desligada: não cria destino nem é processado pelo agendador", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId);
    process.env.TIKTOK_ENABLED = "false";
    await expect(
      destService.resolveTikTokDestination(seed.userId, { accountId, caption: null, settings: directPrivate }, { postType: "reels", hasVideo: true, mainCaption: "x" }),
    ).rejects.toThrow(/habilitada/);
    const results = await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 });
    expect(results).toHaveLength(0);
    expect((await readDest(destId)).status).toBe("SCHEDULED");
    await expect(publish.publishTikTokDestination(destId, seed.userId)).rejects.toMatchObject({ reason: "disabled" });
  });
});

describe("liberação por e-mail (primeiro teste em produção)", () => {
  it("com TIKTOK_ALLOWED_EMAILS, só os e-mails da lista enxergam e usam o TikTok", async () => {
    const { tiktokEnabledForUser } = await import("@/lib/tiktok/backend/tiktok-access");
    const a = await seedUserWithAccount(db, "a");
    const b = await seedUserWithAccount(db, "b");
    const accountOfB = await seedTikTok(b);
    process.env.TIKTOK_ALLOWED_EMAILS = " USERa@example.com ";
    try {
      expect(await tiktokEnabledForUser(a.userId)).toBe(true);
      expect(await tiktokEnabledForUser(b.userId)).toBe(false);
      await expect(
        destService.resolveTikTokDestination(b.userId, { accountId: accountOfB, caption: null, settings: directPrivate }, { postType: "reels", hasVideo: true, mainCaption: "x" }),
      ).rejects.toThrow(/habilitada/);
    } finally {
      delete process.env.TIKTOK_ALLOWED_EMAILS;
    }
    expect(await tiktokEnabledForUser(b.userId)).toBe(true);
  });
});

describe("publicação", () => {
  it("somente TikTok: Direct Post com FILE_UPLOAD até PUBLICADO, com legenda própria", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed, { publishToInstagram: false });
    const destId = await addTikTok(postId, seed, accountId, directPrivate, "Legenda só do TikTok #fyp");
    tt.initTikTokDirectPost.mockResolvedValue({ publishId: "v_pub_1", uploadUrl: "https://open-upload.tiktokapis.com/upload?x=1" });
    tt.fetchTikTokPublishStatus.mockResolvedValue({ status: "PUBLISH_COMPLETE", failReason: null, publicPostIds: ["7351234567890123456"], uploadedBytes: null, downloadedBytes: null });

    const results = await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 });
    expect(results).toEqual([expect.objectContaining({ destinationId: destId, platform: "tiktok", status: "PUBLISHED" })]);

    const init = tt.initTikTokDirectPost.mock.calls[0][1];
    expect(init.postInfo).toMatchObject({ privacy_level: "SELF_ONLY", title: "Legenda só do TikTok #fyp", disable_comment: false, disable_duet: true, disable_stitch: true });
    expect(init.sourceInfo).toEqual({ source: "FILE_UPLOAD", video_size: 3_000_000, chunk_size: 3_000_000, total_chunk_count: 1 });
    expect(tt.uploadTikTokChunk).toHaveBeenCalledTimes(1);

    const dest = await readDest(destId);
    expect(dest.status).toBe("PUBLISHED");
    expect(dest.external_upload_id).toBe("v_pub_1");
    expect(dest.external_publication_id).toBe("7351234567890123456");
    expect(dest.external_publication_url).toBe("https://www.tiktok.com/@alilu.curiosidades/video/7351234567890123456");
    // O link de envio do TikTok só fica cifrado no banco.
    expect((dest.transfer_state as { uploadUrlEncrypted?: string }).uploadUrlEncrypted).toMatch(/^enc:/);
    expect((await readPost(postId)).status).toBe("PUBLISHED");
  });

  it("processamento demorado: fica PROCESSANDO e o próximo disparo só consulta o status", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId);
    tt.initTikTokDirectPost.mockResolvedValue({ publishId: "v_pub_2", uploadUrl: "https://upload" });
    tt.fetchTikTokPublishStatus.mockResolvedValueOnce({ status: "PROCESSING_UPLOAD", failReason: null, publicPostIds: [], uploadedBytes: 1, downloadedBytes: null });

    const first = await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 });
    expect(first[0].status).toBe("PROCESSING");
    expect((await readDest(destId)).status).toBe("PROCESSING");

    // Webhook do TikTok antecipa a próxima consulta (não decide o resultado).
    const outcome = await webhook.handleTikTokWebhookEvent({ event: "post.publish.complete", user_openid: "open-1", content: JSON.stringify({ publish_id: "v_pub_2" }) });
    expect(outcome).toMatchObject({ handled: "status_check", affected: 1 });
    expect((await readDest(destId)).status).toBe("PROCESSING");

    tt.fetchTikTokPublishStatus.mockResolvedValueOnce({ status: "PUBLISH_COMPLETE", failReason: null, publicPostIds: [], uploadedBytes: null, downloadedBytes: null });
    const second = await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 });
    expect(second[0].status).toBe("PUBLISHED");
    expect(tt.initTikTokDirectPost).toHaveBeenCalledTimes(1);
    // Privado sem id público: link do perfil, nunca um link público inventado.
    expect((await readDest(destId)).external_publication_url).toBe("https://www.tiktok.com/@alilu.curiosidades");
  });

  it("modo inbox: 'Enviado ao TikTok', dependendo de ação da pessoa no app", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId, inbox);
    tt.initTikTokInboxUpload.mockResolvedValue({ publishId: "v_inbox_1", uploadUrl: "https://upload" });
    tt.fetchTikTokPublishStatus.mockResolvedValue({ status: "SEND_TO_USER_INBOX", failReason: null, publicPostIds: [], uploadedBytes: null, downloadedBytes: null });

    expect(await publish.publishTikTokDestination(destId, seed.userId)).toBe("SENT_TO_INBOX");
    expect(tt.initTikTokDirectPost).not.toHaveBeenCalled();
    expect(tt.queryTikTokCreatorInfo).not.toHaveBeenCalled();
    expect((await readDest(destId)).status).toBe("SENT_TO_INBOX");
    expect((await readPost(postId)).status).toBe("NEEDS_REVIEW");
  });

  it("privacidade escolhida deixou de existir no creator_info → aguarda confirmação da pessoa", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId);
    tt.queryTikTokCreatorInfo.mockResolvedValue({ ...creator, privacyLevelOptions: ["PUBLIC_TO_EVERYONE"] });

    expect(await publish.publishTikTokDestination(destId, seed.userId, { trigger: "scheduler" })).toBe("AWAITING_USER");
    expect(tt.initTikTokDirectPost).not.toHaveBeenCalled();
    expect((await readDest(destId)).status).toBe("AWAITING_USER");
  });

  it("vídeo incompatível: falha clara, sem chamar o TikTok", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId);
    const { TikTokPublishValidationError } = await import("@/lib/tiktok/backend/tiktok-errors");
    media.inspectTikTokVideo.mockRejectedValue(new TikTokPublishValidationError("O vídeo tem 2 s; o TikTok exige pelo menos 3 s.", "media"));

    await expect(publish.publishTikTokDestination(destId, seed.userId)).rejects.toThrow(/pelo menos 3 s/);
    expect(tt.initTikTokDirectPost).not.toHaveBeenCalled();
    expect((await readDest(destId)).status).toBe("FAILED");
  });

  it("Instagram + TikTok: falha só no TikTok, Instagram publica e o retry reenvia só o TikTok", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed, { publishToInstagram: true });
    const destId = await addTikTok(postId, seed, accountId);
    ig.createReelMediaContainer.mockResolvedValue("container-1");
    ig.getMediaContainerStatus.mockResolvedValue("FINISHED");
    ig.publishMediaContainer.mockResolvedValue("ig-media-1");
    tt.initTikTokDirectPost.mockRejectedValue(new TikTokApiError("spam", "spam_risk_too_many_posts", 403));

    await igScheduler.runInstagramScheduler({ timeBudgetMs: 5_000 });
    const firstRun = await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 });
    expect(firstRun[0].status).toBe("RETRY_SCHEDULED");
    expect((await readPost(postId)).status).toBe("PUBLISHED");
    const failed = await readDest(destId);
    expect(failed.status).toBe("SCHEDULED");
    expect(failed.request_started_at).toBeNull();
    expect(new Date(failed.next_attempt_at as string).getTime()).toBeGreaterThan(Date.now() + 59 * 60_000);

    // Antes do horário de retry, nada é reprocessado.
    expect(await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 })).toHaveLength(0);

    // "Tentar novamente" manual: só o TikTok, o Instagram não é chamado de novo.
    tt.initTikTokDirectPost.mockResolvedValue({ publishId: "v_pub_3", uploadUrl: "https://upload" });
    tt.fetchTikTokPublishStatus.mockResolvedValue({ status: "PUBLISH_COMPLETE", failReason: null, publicPostIds: ["1"], uploadedBytes: null, downloadedBytes: null });
    expect(await publish.publishTikTokDestination(destId, seed.userId, { trigger: "retry" })).toBe("PUBLISHED");
    expect(ig.publishMediaContainer).toHaveBeenCalledTimes(1);
  });

  it("três redes: Instagram, Facebook e TikTok na mesma publicação, cada uma com seu destino", async () => {
    const seed = await seedUserWithAccount(db);
    const tiktokId = await seedTikTok(seed);
    const [page] = await db.sql`
      insert into facebook_pages (user_id, page_id, page_name, page_access_token_encrypted, facebook_user_id, status)
      values (${seed.userId}, 'page-1', 'Alilu', 'page-token', 'fb-user', 'connected') returning id`;
    const postId = await makeReel(seed, { publishToInstagram: true });
    await socialDest.applyFacebookDestinations(postId, seed.userId, { instagram: true, facebookPageIds: [page.id as string], facebookCaption: null });
    await addTikTok(postId, seed, tiktokId);
    const rows = await db.sql`select platform from social_publication_destinations where post_id = ${postId} order by platform`;
    expect(rows.map((row) => row.platform)).toEqual(["facebook", "tiktok"]);
    // Gravar de novo o Facebook não remove o TikTok, e vice-versa.
    await socialDest.applyFacebookDestinations(postId, seed.userId, { instagram: true, facebookPageIds: [page.id as string], facebookCaption: "nova" });
    await addTikTok(postId, seed, tiktokId, inbox);
    const after = await db.sql`select platform from social_publication_destinations where post_id = ${postId} order by platform`;
    expect(after.map((row) => row.platform)).toEqual(["facebook", "tiktok"]);
    const views = await destRepo.listDestinationsForPost(postId, seed.userId);
    expect(views.find((view) => view.platform === "tiktok")?.platformSettings).toMatchObject({ mode: "inbox" });
  });

  it("resultado desconhecido na inicialização: nunca reenvia sozinho (Precisa de verificação)", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId);
    tt.initTikTokDirectPost.mockRejectedValue(new TikTokApiError("timeout", "network_error", null, true));

    await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 });
    let dest = await readDest(destId);
    expect(dest.request_started_at).not.toBeNull();
    // O destino pode ter sido reagendado (transitório) — mas o agendador nunca repete o POST.
    await db.sql`update social_publication_destinations set next_attempt_at = now() - interval '1 second' where id = ${destId}`;
    await scheduler.runSocialDestinationsScheduler({ timeBudgetMs: 30_000 });
    expect(tt.initTikTokDirectPost).toHaveBeenCalledTimes(1);
    dest = await readDest(destId);
    expect(dest.status).toBe("NEEDS_REVIEW");
  });

  it("duas execuções simultâneas: só uma faz o claim (sem envio duplicado)", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId);
    const first = await destRepo.claimDestinationForManualPublish(destId, seed.userId, "lock-a", 300);
    const second = await destRepo.claimDestinationForManualPublish(destId, seed.userId, "lock-b", 300);
    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(await publish.publishTikTokDestination(destId, seed.userId)).toBe("PROCESSING");
    expect(tt.initTikTokDirectPost).not.toHaveBeenCalled();
  });

  it("isolamento: outro usuário não publica nem lê o destino", async () => {
    const a = await seedUserWithAccount(db, "a");
    const b = await seedUserWithAccount(db, "b");
    const accountId = await seedTikTok(a);
    const postId = await makeReel(a);
    const destId = await addTikTok(postId, a, accountId);
    await expect(publish.publishTikTokDestination(destId, b.userId)).rejects.toMatchObject({ reason: "validation" });
    expect(await destRepo.listDestinationsForPost(postId, b.userId)).toHaveLength(0);
    expect(tt.initTikTokDirectPost).not.toHaveBeenCalled();
  });

  it("token revogado no TikTok: destino falha e a conta fica 'precisa reconectar'", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    const postId = await makeReel(seed);
    const destId = await addTikTok(postId, seed, accountId);
    tt.queryTikTokCreatorInfo.mockRejectedValue(new TikTokApiError("invalid", "access_token_invalid", 401));
    await expect(publish.publishTikTokDestination(destId, seed.userId)).rejects.toBeInstanceOf(publish.TikTokPublishError);
    const [account] = await db.sql`select status from tiktok_accounts where id = ${accountId}`;
    expect(account.status).toBe("needs_reconnect");
    expect((await readDest(destId)).status).toBe("FAILED");
  });

  it("webhook authorization.removed desconecta a conta", async () => {
    const seed = await seedUserWithAccount(db);
    const accountId = await seedTikTok(seed);
    await webhook.handleTikTokWebhookEvent({ event: "authorization.removed", user_openid: "open-1", content: "{}" });
    const [account] = await db.sql`select status, access_token_encrypted from tiktok_accounts where id = ${accountId}`;
    // Tokens apagados (não servem mais) e a conta pede reconexão.
    expect(account.status).toBe("needs_reconnect");
    expect(account.access_token_encrypted).toBeNull();
  });
});
