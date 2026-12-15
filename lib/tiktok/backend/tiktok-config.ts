import "server-only";
import { SITE_URL } from "@/lib/seo/site";
import { TIKTOK_SCOPES } from "@/lib/tiktok/tiktok-rules";

/**
 * Configuração da integração com o TikTok (Login Kit + Content Posting API).
 *
 * Variáveis de ambiente (ver .env.example e docs/tiktok-integration.md):
 *   TIKTOK_ENABLED=false            feature flag: sem "true" nada do TikTok aparece nem roda
 *   TIKTOK_CLIENT_KEY=              Client key do app no TikTok Developers
 *   TIKTOK_CLIENT_SECRET=           Client secret (também assina os webhooks)
 *   TIKTOK_REDIRECT_URI=            https://alilu.com.br/api/tiktok/oauth/callback
 *   TIKTOK_APP_AUDITED=false        (opcional) "true" só depois que o TikTok aprovar a auditoria
 *                                   do app; antes disso as publicações diretas ficam
 *                                   restritas a "Somente eu" (privado).
 *   TIKTOK_PULL_FROM_URL_PREFIXES=  (opcional) prefixos de URL VERIFICADOS no TikTok
 *                                   Developers; vídeos nesses prefixos usam PULL_FROM_URL,
 *                                   os demais usam FILE_UPLOAD.
 *   TIKTOK_ALLOWED_EMAILS=          (opcional) e-mails (separados por vírgula) dos usuários do
 *                                   Alilu que enxergam o TikTok. Vazio = todos. Serve para o
 *                                   primeiro teste em produção sem liberar para ninguém mais.
 */

export const TIKTOK_CALLBACK_PATH = "/api/tiktok/oauth/callback";
export const TIKTOK_AUTHORIZE_URL = "https://www.tiktok.com/v2/auth/authorize/";
export const TIKTOK_API_BASE = "https://open.tiktokapis.com";

export function tiktokFeatureFlag(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.TIKTOK_ENABLED ?? "").trim().toLowerCase() === "true";
}

/** Habilitado = flag ligada E credenciais presentes. */
export function tiktokEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return tiktokFeatureFlag(env) && Boolean(env.TIKTOK_CLIENT_KEY?.trim() && env.TIKTOK_CLIENT_SECRET?.trim());
}

/** E-mails liberados para o TikTok (minúsculos). Lista vazia = todos os usuários. */
export function tiktokAllowedEmails(env: NodeJS.ProcessEnv = process.env): string[] {
  return (env.TIKTOK_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function tiktokAllowedForEmail(email: string | null | undefined, env: NodeJS.ProcessEnv = process.env): boolean {
  const allowed = tiktokAllowedEmails(env);
  if (allowed.length === 0) return true;
  return Boolean(email && allowed.includes(email.trim().toLowerCase()));
}

/**
 * App ainda não auditado pelo TikTok: todo conteúdo enviado pela Direct
 * Post API fica restrito à visualização privada. O Alilu então só oferece
 * "Somente eu" — nunca diz que algo ficou público.
 */
export function tiktokAppAudited(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.TIKTOK_APP_AUDITED ?? "").trim().toLowerCase() === "true";
}

export class TikTokNotConfiguredError extends Error {
  constructor() {
    super("A integração com o TikTok ainda não está habilitada neste ambiente.");
    this.name = "TikTokNotConfiguredError";
  }
}

export function tiktokCredentials(env: NodeJS.ProcessEnv = process.env): { clientKey: string; clientSecret: string } {
  if (!tiktokEnabled(env)) throw new TikTokNotConfiguredError();
  return { clientKey: (env.TIKTOK_CLIENT_KEY as string).trim(), clientSecret: (env.TIKTOK_CLIENT_SECRET as string).trim() };
}

/**
 * Redirect URI: precisa ser absoluta, https, estática e sem query/fragmento
 * (regras do Login Kit for Web) e IGUAL à cadastrada no portal.
 */
export function tiktokRedirectUri(requestUrl: string, env: NodeJS.ProcessEnv = process.env): string {
  const explicit = env.TIKTOK_REDIRECT_URI?.trim();
  const isProduction = env.VERCEL_ENV === "production" || (env.NODE_ENV === "production" && !env.VERCEL_ENV);
  const uri = explicit || (isProduction ? `${SITE_URL.replace(/\/$/, "")}${TIKTOK_CALLBACK_PATH}` : new URL(TIKTOK_CALLBACK_PATH, requestUrl).toString());
  const parsed = new URL(uri);
  if (parsed.search || parsed.hash) throw new Error("TIKTOK_REDIRECT_URI não pode ter query string nem fragmento.");
  if (isProduction && parsed.protocol !== "https:") throw new Error("Em produção a TIKTOK_REDIRECT_URI precisa ser https.");
  return parsed.toString();
}

export function buildTikTokAuthorizeUrl(input: { clientKey: string; redirectUri: string; state: string; scopes?: readonly string[] }): string {
  const url = new URL(TIKTOK_AUTHORIZE_URL);
  url.searchParams.set("client_key", input.clientKey);
  url.searchParams.set("scope", (input.scopes ?? TIKTOK_SCOPES).join(","));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("state", input.state);
  // Sempre mostra a tela de consentimento (reconectar/trocar de conta fica explícito).
  url.searchParams.set("disable_auto_auth", "1");
  return url.toString();
}

/** Prefixos verificados para PULL_FROM_URL (https, sem query). Vazio = sempre FILE_UPLOAD. */
export function tiktokPullFromUrlPrefixes(env: NodeJS.ProcessEnv = process.env): string[] {
  return (env.TIKTOK_PULL_FROM_URL_PREFIXES ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => {
      try {
        const parsed = new URL(item);
        return parsed.protocol === "https:" && !parsed.search && !parsed.hash;
      } catch {
        return false;
      }
    });
}

/** PULL_FROM_URL só para URLs https dentro de um prefixo verificado (sem redirecionamento). */
export function shouldPullFromUrl(videoUrl: string, prefixes: string[]): boolean {
  let parsed: URL;
  try {
    parsed = new URL(videoUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return false;
  return prefixes.some((prefix) => videoUrl.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`) || videoUrl === prefix);
}
