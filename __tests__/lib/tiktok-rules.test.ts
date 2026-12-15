// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  EMPTY_TIKTOK_SETTINGS,
  availableTikTokModes,
  buildTikTokPostInfo,
  parseTikTokSettings,
  planTikTokChunks,
  tiktokChunkRange,
  tiktokDeclaration,
  validateTikTokSettings,
  validateTikTokVideoSpecs,
  type TikTokCreatorInfo,
} from "@/lib/tiktok/tiktok-rules";

vi.mock("@/lib/db/client", () => ({ getDb: () => null }));

const { extractInt64List } = await import("@/lib/tiktok/backend/tiktok-api-client");
const { verifyTikTokSignature } = await import("@/lib/tiktok/backend/tiktok-webhook");
const { shouldPullFromUrl, tiktokEnabled, tiktokRedirectUri, buildTikTokAuthorizeUrl } = await import("@/lib/tiktok/backend/tiktok-config");

const creator: TikTokCreatorInfo = {
  username: "alilucuriosidades",
  nickname: "Alilu Curiosidades",
  avatarUrl: null,
  privacyLevelOptions: ["SELF_ONLY", "PUBLIC_TO_EVERYONE"],
  commentDisabled: false,
  duetDisabled: true,
  stitchDisabled: false,
  maxVideoPostDurationSec: 180,
};

describe("regras do TikTok", () => {
  it("exige privacidade escolhida explicitamente (sem padrão) no modo direto", () => {
    expect(validateTikTokSettings(EMPTY_TIKTOK_SETTINGS)).toMatch(/quem pode ver/);
    expect(validateTikTokSettings({ ...EMPTY_TIKTOK_SETTINGS, privacyLevel: "SELF_ONLY" })).toBeNull();
    // Modo "finalizar no app": a privacidade é escolhida no próprio TikTok.
    expect(validateTikTokSettings({ ...EMPTY_TIKTOK_SETTINGS, mode: "inbox" })).toBeNull();
  });

  it("recusa privacidade que a conta não oferece e parceria paga privada", () => {
    expect(validateTikTokSettings({ ...EMPTY_TIKTOK_SETTINGS, privacyLevel: "FOLLOWER_OF_CREATOR" }, creator)).toMatch(/não está disponível/);
    expect(
      validateTikTokSettings({ ...EMPTY_TIKTOK_SETTINGS, privacyLevel: "SELF_ONLY", commercialContent: true, brandedContent: true }),
    ).toMatch(/parceria paga/);
    expect(validateTikTokSettings({ ...EMPTY_TIKTOK_SETTINGS, privacyLevel: "SELF_ONLY", commercialContent: true })).toMatch(/promove/);
  });

  it("interações ficam desligadas por padrão e respeitam o que a conta desativou", () => {
    const info = buildTikTokPostInfo({ ...EMPTY_TIKTOK_SETTINGS, privacyLevel: "SELF_ONLY", allowDuet: true, allowComment: true }, "legenda #a", creator);
    expect(info).toMatchObject({
      title: "legenda #a",
      privacy_level: "SELF_ONLY",
      disable_comment: false,
      disable_duet: true, // a conta desativou Dueto
      disable_stitch: true, // não foi ligado pela pessoa
      brand_content_toggle: false,
      brand_organic_toggle: false,
      is_aigc: false,
    });
  });

  it("declaração muda com conteúdo de marca", () => {
    expect(tiktokDeclaration({ commercialContent: false, brandedContent: false }).links).toHaveLength(1);
    expect(tiktokDeclaration({ commercialContent: true, brandedContent: true }).text).toMatch(/Conteúdo de Marca/);
  });

  it("valida o vídeo (codec, resolução, fps e duração máxima da conta)", () => {
    expect(validateTikTokVideoSpecs({ width: 1080, height: 1920, durationSeconds: 60, videoCodec: "h264", fps: 30, hasVideo: true }, 180)).toBeNull();
    expect(validateTikTokVideoSpecs({ width: 1080, height: 1920, durationSeconds: 200, videoCodec: "h264", fps: 30 }, 180)).toMatch(/até 3 min/);
    expect(validateTikTokVideoSpecs({ width: 200, height: 300 })).toMatch(/Resolução/);
    expect(validateTikTokVideoSpecs({ fps: 15 })).toMatch(/fps/);
    expect(validateTikTokVideoSpecs({ videoCodec: "prores" })).toMatch(/PRORES/);
    expect(validateTikTokVideoSpecs({ durationSeconds: 1 })).toMatch(/3 segundos/);
  });

  it("planeja as partes do envio conforme o Media Transfer Guide", () => {
    expect(planTikTokChunks(3 * 1024 * 1024)).toEqual({ chunkSize: 3 * 1024 * 1024, totalChunkCount: 1 });
    expect(planTikTokChunks(8 * 1024 * 1024)).toEqual({ chunkSize: 8 * 1024 * 1024, totalChunkCount: 1 });
    // 15 MB: uma parte "de 10 MB" que leva o resto (a última parte pode passar do chunk_size).
    expect(planTikTokChunks(15 * 1024 * 1024)).toEqual({ chunkSize: 10 * 1024 * 1024, totalChunkCount: 1 });
    expect(planTikTokChunks(50 * 1024 * 1024)).toEqual({ chunkSize: 10 * 1024 * 1024, totalChunkCount: 5 });
    const size = 105 * 1024 * 1024 + 123;
    const plan = planTikTokChunks(size);
    expect(plan.totalChunkCount).toBe(10);
    const last = tiktokChunkRange(plan.totalChunkCount - 1, plan, size);
    expect(last.end).toBe(size - 1);
    expect(last.end - last.start + 1).toBeLessThanOrEqual(128 * 1024 * 1024);
    expect(tiktokChunkRange(0, plan, size)).toEqual({ start: 0, end: plan.chunkSize - 1 });
  });

  it("lê configurações com segurança e deriva as modalidades dos escopos", () => {
    expect(parseTikTokSettings({ mode: "direct", privacyLevel: "HACK" })).toBeNull();
    expect(parseTikTokSettings({ mode: "inbox", brandedContent: true })?.brandedContent).toBe(false);
    expect(availableTikTokModes(["user.info.basic", "video.upload"])).toEqual(["inbox"]);
    expect(availableTikTokModes(["video.publish", "video.upload"])).toEqual(["direct", "inbox"]);
  });

  it("preserva ids int64 do status sem perder precisão", () => {
    const raw = '{"data":{"status":"PUBLISH_COMPLETE","publicaly_available_post_id":[7350123456789012345]},"error":{"code":"ok"}}';
    expect(extractInt64List(raw, ["publicaly_available_post_id"])).toEqual(["7350123456789012345"]);
  });

  it("confere a assinatura dos webhooks (HMAC com o client secret)", async () => {
    const { createHmac } = await import("node:crypto");
    const body = '{"event":"authorization.removed"}';
    const t = 1_800_000_000;
    const s = createHmac("sha256", "segredo").update(`${t}.${body}`).digest("hex");
    expect(verifyTikTokSignature(`t=${t},s=${s}`, body, "segredo", t + 10)).toBe(true);
    expect(verifyTikTokSignature(`t=${t},s=${s}`, body + " ", "segredo", t + 10)).toBe(false);
    expect(verifyTikTokSignature(`t=${t},s=${s}`, body, "outro", t + 10)).toBe(false);
    expect(verifyTikTokSignature(`t=${t},s=${s}`, body, "segredo", t + 3600)).toBe(false);
    expect(verifyTikTokSignature(null, body, "segredo", t)).toBe(false);
  });

  it("feature flag, redirect URI e PULL_FROM_URL só em prefixo verificado", () => {
    expect(tiktokEnabled({ TIKTOK_ENABLED: "false", TIKTOK_CLIENT_KEY: "k", TIKTOK_CLIENT_SECRET: "s" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(tiktokEnabled({ TIKTOK_ENABLED: "true", TIKTOK_CLIENT_KEY: "k" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(tiktokEnabled({ TIKTOK_ENABLED: "true", TIKTOK_CLIENT_KEY: "k", TIKTOK_CLIENT_SECRET: "s" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(
      tiktokRedirectUri("https://preview.example.com/x", { VERCEL_ENV: "production", TIKTOK_REDIRECT_URI: "https://alilu.com.br/api/tiktok/oauth/callback" } as unknown as NodeJS.ProcessEnv),
    ).toBe("https://alilu.com.br/api/tiktok/oauth/callback");
    expect(() => tiktokRedirectUri("https://x", { TIKTOK_REDIRECT_URI: "https://alilu.com.br/cb?x=1" } as unknown as NodeJS.ProcessEnv)).toThrow();
    const url = new URL(buildTikTokAuthorizeUrl({ clientKey: "ck", redirectUri: "https://alilu.com.br/api/tiktok/oauth/callback", state: "st" }));
    expect(url.searchParams.get("scope")).toBe("user.info.basic,video.publish,video.upload");
    expect(url.searchParams.get("response_type")).toBe("code");
    const prefixes = ["https://media.alilu.com.br/tiktok/"];
    expect(shouldPullFromUrl("https://media.alilu.com.br/tiktok/v.mp4", prefixes)).toBe(true);
    expect(shouldPullFromUrl("https://media.alilu.com.br/outro/v.mp4", prefixes)).toBe(false);
    expect(shouldPullFromUrl("http://media.alilu.com.br/tiktok/v.mp4", prefixes)).toBe(false);
    expect(shouldPullFromUrl("https://media.alilu.com.br.evil.com/tiktok/v.mp4", prefixes)).toBe(false);
  });
});
