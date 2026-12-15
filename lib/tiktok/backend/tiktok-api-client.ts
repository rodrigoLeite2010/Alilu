import "server-only";
import { TIKTOK_API_BASE } from "@/lib/tiktok/backend/tiktok-config";
import { TIKTOK_PRIVACY_LEVELS, type TikTokCreatorInfo, type TikTokPrivacyLevel } from "@/lib/tiktok/tiktok-rules";

/**
 * Cliente HTTP da API OFICIAL do TikTok (open.tiktokapis.com, v2).
 * Nenhum outro meio é usado (sem automação de navegador, sem senha, sem
 * API não oficial). Tokens nunca vão para log nem para mensagens de erro.
 */

const DEFAULT_TIMEOUT_MS = 20_000;

export class TikTokApiError extends Error {
  constructor(
    message: string,
    /** Código do TikTok (ex.: access_token_invalid) ou "network"/"http_5xx"/"invalid_response". */
    readonly code: string,
    readonly httpStatus: number | null,
    /** true = a requisição pode ter sido processada sem sabermos o resultado (timeout, queda). */
    readonly unknownOutcome = false,
    readonly logId: string | null = null,
  ) {
    super(message);
    this.name = "TikTokApiError";
  }
}

type FetchLike = typeof fetch;
let fetchImpl: FetchLike = (...args) => fetch(...args);

/** Só para testes. */
export function setTikTokFetchForTests(impl: FetchLike | null): void {
  fetchImpl = impl ?? ((...args) => fetch(...args));
}

async function send(url: string, init: RequestInit, timeoutMs = DEFAULT_TIMEOUT_MS, nonIdempotent = false): Promise<Response> {
  try {
    return await fetchImpl(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new TikTokApiError("Não foi possível falar com o TikTok agora.", "network", null, nonIdempotent);
  }
}

interface TikTokEnvelope<T> {
  data?: T;
  error?: { code?: string; message?: string; log_id?: string; logid?: string };
}

/** Resposta padrão da Content Posting API / User API: `error.code === "ok"` = sucesso. */
async function readEnvelope<T>(response: Response, nonIdempotent = false): Promise<T> {
  let body: TikTokEnvelope<T> | null = null;
  try {
    body = (await response.json()) as TikTokEnvelope<T>;
  } catch {
    body = null;
  }
  const code = body?.error?.code ?? (response.ok ? "invalid_response" : `http_${response.status}`);
  const logId = body?.error?.log_id ?? body?.error?.logid ?? null;
  if (!body) {
    // 5xx sem corpo após um POST não idempotente: resultado desconhecido.
    throw new TikTokApiError("Resposta inválida do TikTok.", response.status >= 500 ? `http_${response.status}` : "invalid_response", response.status, nonIdempotent && response.status >= 500, logId);
  }
  if (code !== "ok") {
    throw new TikTokApiError(body.error?.message?.slice(0, 300) || "O TikTok recusou a requisição.", code, response.status, false, logId);
  }
  return (body.data ?? {}) as T;
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" };
}

// ---------------------------------------------------------------------------
// OAuth (Login Kit) — /v2/oauth/token/ e /v2/oauth/revoke/
// ---------------------------------------------------------------------------

export interface TikTokTokenSet {
  openId: string;
  scopes: string[];
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

async function tokenRequest(params: Record<string, string>, now: Date): Promise<TikTokTokenSet> {
  const response = await send(`${TIKTOK_API_BASE}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams(params).toString(),
  });
  let body: Record<string, unknown> | null = null;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }
  if (!body) throw new TikTokApiError("Resposta inválida do TikTok.", `http_${response.status}`, response.status);
  if (typeof body.error === "string" && body.error) {
    throw new TikTokApiError(
      typeof body.error_description === "string" ? body.error_description.slice(0, 300) : "O TikTok recusou a autorização.",
      body.error,
      response.status,
      false,
      typeof body.log_id === "string" ? body.log_id : null,
    );
  }
  const accessToken = typeof body.access_token === "string" ? body.access_token : "";
  const refreshToken = typeof body.refresh_token === "string" ? body.refresh_token : "";
  const openId = typeof body.open_id === "string" ? body.open_id : "";
  if (!accessToken || !refreshToken || !openId) throw new TikTokApiError("Resposta de token incompleta do TikTok.", "invalid_response", response.status);
  const expiresIn = Number(body.expires_in ?? 86400);
  const refreshExpiresIn = Number(body.refresh_expires_in ?? 31536000);
  return {
    openId,
    scopes: String(body.scope ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    accessToken,
    accessTokenExpiresAt: new Date(now.getTime() + (Number.isFinite(expiresIn) ? expiresIn : 86400) * 1000),
    refreshToken,
    refreshTokenExpiresAt: new Date(now.getTime() + (Number.isFinite(refreshExpiresIn) ? refreshExpiresIn : 31536000) * 1000),
  };
}

export function exchangeTikTokCode(input: { clientKey: string; clientSecret: string; code: string; redirectUri: string }, now = new Date()) {
  return tokenRequest(
    {
      client_key: input.clientKey,
      client_secret: input.clientSecret,
      code: input.code,
      grant_type: "authorization_code",
      redirect_uri: input.redirectUri,
    },
    now,
  );
}

/** O refresh token devolvido PODE ser diferente do enviado: sempre persistir o novo. */
export function refreshTikTokToken(input: { clientKey: string; clientSecret: string; refreshToken: string }, now = new Date()) {
  return tokenRequest(
    { client_key: input.clientKey, client_secret: input.clientSecret, grant_type: "refresh_token", refresh_token: input.refreshToken },
    now,
  );
}

export async function revokeTikTokToken(input: { clientKey: string; clientSecret: string; accessToken: string }): Promise<void> {
  const response = await send(`${TIKTOK_API_BASE}/v2/oauth/revoke/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: input.clientKey, client_secret: input.clientSecret, token: input.accessToken }).toString(),
  });
  if (!response.ok) throw new TikTokApiError("O TikTok não confirmou a revogação.", `http_${response.status}`, response.status);
}

// ---------------------------------------------------------------------------
// User info (user.info.basic)
// ---------------------------------------------------------------------------

export interface TikTokUserInfo {
  openId: string;
  unionId: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export async function getTikTokUserInfo(accessToken: string): Promise<TikTokUserInfo> {
  const url = `${TIKTOK_API_BASE}/v2/user/info/?fields=open_id,union_id,avatar_url,display_name`;
  const response = await send(url, { method: "GET", headers: { Authorization: `Bearer ${accessToken}` } });
  const data = await readEnvelope<{ user?: Record<string, unknown> }>(response);
  const user = data.user ?? {};
  return {
    openId: String(user.open_id ?? ""),
    unionId: typeof user.union_id === "string" ? user.union_id : null,
    displayName: typeof user.display_name === "string" ? user.display_name : null,
    avatarUrl: typeof user.avatar_url === "string" ? user.avatar_url : null,
  };
}

// ---------------------------------------------------------------------------
// Content Posting API
// ---------------------------------------------------------------------------

/** POST /v2/post/publish/creator_info/query/ (video.publish). */
export async function queryTikTokCreatorInfo(accessToken: string): Promise<TikTokCreatorInfo> {
  const response = await send(`${TIKTOK_API_BASE}/v2/post/publish/creator_info/query/`, { method: "POST", headers: bearer(accessToken), body: "{}" });
  const data = await readEnvelope<Record<string, unknown>>(response);
  const options = Array.isArray(data.privacy_level_options) ? data.privacy_level_options : [];
  const max = Number(data.max_video_post_duration_sec);
  return {
    username: typeof data.creator_username === "string" ? data.creator_username : null,
    nickname: typeof data.creator_nickname === "string" ? data.creator_nickname : null,
    avatarUrl: typeof data.creator_avatar_url === "string" ? data.creator_avatar_url : null,
    privacyLevelOptions: options.filter((item): item is TikTokPrivacyLevel => (TIKTOK_PRIVACY_LEVELS as readonly string[]).includes(String(item))),
    commentDisabled: data.comment_disabled === true,
    duetDisabled: data.duet_disabled === true,
    stitchDisabled: data.stitch_disabled === true,
    maxVideoPostDurationSec: Number.isFinite(max) && max > 0 ? max : null,
  };
}

export type TikTokSourceInfo =
  | { source: "PULL_FROM_URL"; video_url: string }
  | { source: "FILE_UPLOAD"; video_size: number; chunk_size: number; total_chunk_count: number };

export interface TikTokInitResult {
  publishId: string;
  uploadUrl: string | null;
}

async function init(path: string, accessToken: string, body: unknown): Promise<TikTokInitResult> {
  // Não idempotente: uma resposta perdida pode ter criado a publicação.
  const response = await send(`${TIKTOK_API_BASE}${path}`, { method: "POST", headers: bearer(accessToken), body: JSON.stringify(body) }, DEFAULT_TIMEOUT_MS, true);
  const data = await readEnvelope<{ publish_id?: string; upload_url?: string }>(response, true);
  if (!data.publish_id) throw new TikTokApiError("O TikTok não devolveu o identificador da publicação.", "invalid_response", response.status, true);
  return { publishId: data.publish_id, uploadUrl: typeof data.upload_url === "string" ? data.upload_url : null };
}

/** Direct Post: POST /v2/post/publish/video/init/ (video.publish). */
export function initTikTokDirectPost(accessToken: string, input: { postInfo: Record<string, unknown>; sourceInfo: TikTokSourceInfo }) {
  return init("/v2/post/publish/video/init/", accessToken, { post_info: input.postInfo, source_info: input.sourceInfo });
}

/** Enviar para finalizar no app: POST /v2/post/publish/inbox/video/init/ (video.upload). */
export function initTikTokInboxUpload(accessToken: string, input: { sourceInfo: TikTokSourceInfo }) {
  return init("/v2/post/publish/inbox/video/init/", accessToken, { source_info: input.sourceInfo });
}

/** PUT de UMA parte no upload_url (sequencial). */
export async function uploadTikTokChunk(input: {
  uploadUrl: string;
  body: Uint8Array;
  start: number;
  end: number;
  total: number;
  contentType: string;
  timeoutMs?: number;
}): Promise<void> {
  const url = new URL(input.uploadUrl);
  if (url.protocol !== "https:") throw new TikTokApiError("URL de upload do TikTok inválida.", "invalid_response", null);
  const response = await send(
    input.uploadUrl,
    {
      method: "PUT",
      headers: {
        "Content-Type": input.contentType,
        "Content-Length": String(input.body.byteLength),
        "Content-Range": `bytes ${input.start}-${input.end}/${input.total}`,
      },
      body: input.body as unknown as BodyInit,
    },
    input.timeoutMs ?? 60_000,
  );
  // 206 = parte recebida; 201 = arquivo completo.
  if (response.status === 201 || response.status === 206 || response.ok) return;
  if (response.status === 403) throw new TikTokApiError("O link de envio do TikTok expirou.", "upload_url_expired", 403);
  throw new TikTokApiError("O TikTok recusou uma parte do vídeo.", `http_${response.status}`, response.status);
}

export type TikTokPublishStatus = "PROCESSING_UPLOAD" | "PROCESSING_DOWNLOAD" | "SEND_TO_USER_INBOX" | "PUBLISH_COMPLETE" | "FAILED";

export interface TikTokStatusResult {
  status: TikTokPublishStatus | string;
  failReason: string | null;
  publicPostIds: string[];
  uploadedBytes: number | null;
  downloadedBytes: number | null;
}

/** POST /v2/post/publish/status/fetch/ — o único jeito de saber o resultado final. */
export async function fetchTikTokPublishStatus(accessToken: string, publishId: string): Promise<TikTokStatusResult> {
  const response = await send(`${TIKTOK_API_BASE}/v2/post/publish/status/fetch/`, {
    method: "POST",
    headers: bearer(accessToken),
    body: JSON.stringify({ publish_id: publishId }),
  });
  // Os ids de post são int64 (19 dígitos): JSON.parse perderia precisão.
  // Lemos o texto cru, extraímos os ids como texto e só então interpretamos.
  const raw = await response.text().catch(() => "");
  const data = await readEnvelope<Record<string, unknown>>(
    new Response(raw || null, { status: response.status, headers: { "Content-Type": "application/json" } }),
  );
  const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
  return {
    status: String(data.status ?? ""),
    failReason: typeof data.fail_reason === "string" && data.fail_reason ? data.fail_reason : null,
    publicPostIds: extractInt64List(raw, ["publicaly_available_post_id", "publicly_available_post_id"]),
    uploadedBytes: num(data.uploaded_bytes),
    downloadedBytes: num(data.downloaded_bytes),
  };
}

/** Extrai uma lista de inteiros grandes do JSON cru, sem passar por Number. */
export function extractInt64List(raw: string, keys: string[]): string[] {
  for (const key of keys) {
    const match = new RegExp(`"${key}"\\s*:\\s*\\[([^\\]]*)\\]`).exec(raw);
    if (match) {
      return match[1]
        .split(",")
        .map((item) => item.trim().replace(/^"|"$/g, ""))
        .filter((item) => /^\d{1,25}$/.test(item));
    }
  }
  return [];
}
