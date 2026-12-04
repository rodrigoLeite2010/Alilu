import "server-only";
import { YoutubeImportError } from "@/lib/youtube-import/backend/errors";
import { isValidYoutubeVideoId } from "@/lib/youtube-import/url";
import type { YoutubeVisibility } from "../types";

const oauthScopes = "https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.upload";
const uploadEndpoint = "https://www.googleapis.com/upload/youtube/v3/videos";

export function youtubeOAuthConfig() {
  const clientId = process.env.YOUTUBE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.YOUTUBE_OAUTH_CLIENT_SECRET?.trim();
  const redirectUri = process.env.YOUTUBE_OAUTH_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri || !URL.canParse(redirectUri)) return null;
  const url = new URL(redirectUri);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) ||
      url.pathname !== "/api/youtube/radar/callback" || url.search || url.hash || url.username || url.password) return null;
  return { clientId, clientSecret, redirectUri };
}

export function youtubeConsentUrl(state: string, challenge: string) {
  const config = youtubeOAuthConfig();
  if (!config) throw new YoutubeImportError("A conexão com o YouTube ainda precisa ser configurada.", "NOT_CONFIGURED", 503);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code",
    scope: oauthScopes, access_type: "offline", prompt: "select_account consent",
    state, code_challenge: challenge, code_challenge_method: "S256",
  }).toString();
  return url;
}

async function tokenRequest(fields: Record<string, string>) {
  const config = youtubeOAuthConfig();
  if (!config) throw new YoutubeImportError("A conexão com o YouTube ainda precisa ser configurada.", "NOT_CONFIGURED", 503);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12_000),
    body: new URLSearchParams({ ...fields, client_id: config.clientId, client_secret: config.clientSecret }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || typeof data?.access_token !== "string") {
    if (data?.error === "invalid_grant") throw new YoutubeImportError("Reconecte o canal do YouTube.", "RECONNECT", 409);
    throw new YoutubeImportError("O Google não autorizou a conexão. Verifique a configuração do YouTube.", "GOOGLE_AUTH", 502);
  }
  return {
    accessToken: data.access_token as string,
    refreshToken: typeof data.refresh_token === "string" ? data.refresh_token as string : null,
    scope: typeof data.scope === "string" ? data.scope.split(" ") as string[] : [],
  };
}

export async function connectYoutubeChannel(code: string, verifier: string) {
  const config = youtubeOAuthConfig();
  if (!config) throw new YoutubeImportError("A conexão com o YouTube ainda precisa ser configurada.", "NOT_CONFIGURED", 503);
  const tokens = await tokenRequest({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: config.redirectUri });
  if (tokens.scope.length && !oauthScopes.split(" ").every((scope) => tokens.scope.includes(scope))) {
    throw new YoutubeImportError("Autorize a leitura do canal e a publicação de vídeos.", "CHANNEL_REQUIRED", 400);
  }
  const response = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { Authorization: `Bearer ${tokens.accessToken}` }, signal: AbortSignal.timeout(12_000), cache: "no-store", redirect: "error",
  });
  const data = await response.json().catch(() => null);
  const channel = Array.isArray(data?.items) && data.items.length === 1 ? data.items[0] : null;
  if (!response.ok || typeof channel?.id !== "string" || typeof channel.snippet?.title !== "string" || !tokens.refreshToken) {
    throw new YoutubeImportError("Selecione um canal do YouTube e autorize a publicação automática.", "CHANNEL_REQUIRED", 400);
  }
  return { id: channel.id as string, title: channel.snippet.title as string, refreshToken: tokens.refreshToken };
}

export async function refreshYoutubeAccess(refreshToken: string) {
  return (await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken })).accessToken;
}

export function checkedUploadUrl(value: string | null) {
  if (!value || !URL.canParse(value)) throw new YoutubeImportError("O YouTube não devolveu uma sessão de envio válida.", "UPLOAD_SESSION", 502);
  const url = new URL(value);
  if (url.origin !== "https://www.googleapis.com" || url.pathname !== "/upload/youtube/v3/videos" || !url.searchParams.has("upload_id") || url.username || url.password) {
    throw new YoutubeImportError("O YouTube não devolveu uma sessão de envio válida.", "UPLOAD_SESSION", 502);
  }
  return url.href;
}

export async function startYoutubeUpload(input: {
  token: string; title: string; description: string; visibility: YoutubeVisibility; madeForKids: boolean; size: number; signal: AbortSignal;
}) {
  const response = await fetch(`${uploadEndpoint}?part=snippet,status&uploadType=resumable&notifySubscribers=false`, {
    method: "POST", redirect: "error", signal: input.signal,
    headers: {
      Authorization: `Bearer ${input.token}`, "Content-Type": "application/json",
      "X-Upload-Content-Length": String(input.size), "X-Upload-Content-Type": "video/mp4",
    },
    body: JSON.stringify({
      snippet: { title: input.title, description: input.description, categoryId: "22" },
      status: { privacyStatus: input.visibility, selfDeclaredMadeForKids: input.madeForKids },
    }),
  });
  if (!response.ok) await uploadError(response);
  return checkedUploadUrl(response.headers.get("Location"));
}

async function uploadError(response: Response): Promise<never> {
  const payload = await response.json().catch(() => null);
  const errors = payload?.error?.errors;
  const reasons = Array.isArray(errors) ? errors.map((error) => error?.reason) : [];
  if (response.status === 401 || reasons.includes("insufficientPermissions")) {
    throw new YoutubeImportError("Reconecte o canal e permita publicar vídeos.", "RECONNECT", 409);
  }
  const retryAfter = { retryAfter: response.headers.get("Retry-After") };
  if (reasons.includes("uploadLimitExceeded")) {
    throw new YoutubeImportError("O canal atingiu o limite diário de envios do YouTube.", "UPLOAD_CHANNEL_LIMIT", 429, retryAfter);
  }
  if (reasons.includes("quotaExceeded") || reasons.includes("dailyLimitExceeded")) {
    throw new YoutubeImportError("A cota diária da API do YouTube foi atingida.", "UPLOAD_PROJECT_QUOTA", 429, retryAfter);
  }
  if (response.status === 429 || reasons.includes("rateLimitExceeded") || reasons.includes("userRateLimitExceeded")) {
    throw new YoutubeImportError("O YouTube limitou temporariamente o ritmo dos envios.", "UPLOAD_RATE_LIMIT", 429, retryAfter);
  }
  if (response.status === 404 || response.status === 410) {
    throw new YoutubeImportError("A sessão de upload expirou. Confira o YouTube Studio antes de reenviar o vídeo.", "UPLOAD_EXPIRED", 409);
  }
  throw new YoutubeImportError("O YouTube recusou o envio. Confira as permissões e os limites do canal.", "UPLOAD_FAILED", 502);
}

export async function transferYoutubeVideo(input: {
  url: string; token: string; size: number; bytes?: Uint8Array<ArrayBuffer>; offset?: number; signal: AbortSignal;
}): Promise<{ offset: number } | { id: string; visibility: YoutubeVisibility | null }> {
  const response = await fetch(checkedUploadUrl(input.url), {
    method: "PUT", redirect: "manual", signal: input.signal,
    headers: {
      Authorization: `Bearer ${input.token}`,
      "Content-Length": String(input.bytes?.byteLength ?? 0),
      "Content-Range": input.bytes ? `bytes ${input.offset ?? 0}-${input.size - 1}/${input.size}` : `bytes */${input.size}`,
      ...(input.bytes ? { "Content-Type": "video/mp4" } : {}),
    },
    body: input.bytes,
  });
  if (response.status === 308) {
    const range = /^bytes=0-(\d+)$/.exec(response.headers.get("Range") ?? "");
    const offset = range ? Number(range[1]) + 1 : 0;
    if (offset <= input.size) return { offset };
  }
  if (!response.ok) await uploadError(response);
  const data = await response.json().catch(() => null);
  if (!isValidYoutubeVideoId(data?.id)) throw new YoutubeImportError("O YouTube ainda não confirmou o vídeo. O Radar vai consultar a mesma sessão de envio.", "UPLOAD_PENDING", 502);
  const visibility = data.status?.privacyStatus;
  return { id: data.id, visibility: visibility === "private" || visibility === "unlisted" || visibility === "public" ? visibility : null };
}
