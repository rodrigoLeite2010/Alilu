import "server-only";
import { decryptSecret, encryptSecret } from "@/lib/instagram/backend/encryption";
import { OAUTH_STATE_MAX_AGE_SECONDS, generateOAuthState, sanitizeOAuthReturnPath, verifySignedOAuthState } from "@/lib/instagram/backend/oauth-state";
import {
  TikTokApiError,
  exchangeTikTokCode,
  getTikTokUserInfo,
  queryTikTokCreatorInfo,
  refreshTikTokToken,
  revokeTikTokToken,
} from "@/lib/tiktok/backend/tiktok-api-client";
import { buildTikTokAuthorizeUrl, tiktokCredentials, tiktokRedirectUri } from "@/lib/tiktok/backend/tiktok-config";
import {
  clearTikTokAccountTokens,
  consumeTikTokOAuthState,
  createTikTokOAuthState,
  getTikTokAccountForUser,
  getTikTokAccountTokens,
  saveRefreshedTikTokTokens,
  setTikTokAccountStatus,
  updateTikTokAccountProfile,
  upsertTikTokAccount,
  type TikTokAccountRecord,
} from "@/lib/tiktok/backend/tiktok-account-repository";
import { RECONNECT_TIKTOK_MESSAGE, classifyTikTokError } from "@/lib/tiktok/backend/tiktok-errors";
import { availableTikTokModes, type TikTokCreatorInfo } from "@/lib/tiktok/tiktok-rules";

/**
 * Conexão da conta TikTok (Login Kit / OAuth 2.0):
 *   start    → state assinado (HMAC, preso ao usuário do Alilu, 10 min) e
 *              guardado só como SHA-256, uso único (CSRF);
 *   callback → confere assinatura + validade + posse do state (mesmo
 *              usuário da sessão), troca o code por tokens no SERVIDOR e
 *              os guarda cifrados. Nada de token no navegador.
 *   refresh  → automático antes de usar (access token vale 24 h); o
 *              refresh token NOVO devolvido pelo TikTok é sempre persistido.
 */

export class TikTokFlowError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = "TikTokFlowError";
  }
}

const TIKTOK_LOG_SCOPE = "tiktok";

function log(event: string, fields: Record<string, string | number | boolean | null | undefined> = {}): void {
  // Lista fechada de campos; nunca token, code ou state.
  console.info(JSON.stringify({ scope: TIKTOK_LOG_SCOPE, event, ...fields }));
}

export async function startTikTokConnect(userId: string, requestUrl: string, returnTo: string | null, now = new Date()): Promise<string> {
  const { clientKey } = tiktokCredentials();
  const redirectUri = tiktokRedirectUri(requestUrl);
  const state = generateOAuthState(userId, now, null);
  await createTikTokOAuthState({
    userId,
    state,
    returnTo: sanitizeOAuthReturnPath(returnTo),
    expiresAt: new Date(now.getTime() + OAUTH_STATE_MAX_AGE_SECONDS * 1000),
  });
  log("oauth.start", { userId });
  return buildTikTokAuthorizeUrl({ clientKey, redirectUri, state });
}

export interface TikTokCallbackResult {
  accountId: string;
  returnTo: string | null;
  missingScopes: string[];
}

export async function handleTikTokCallback(input: {
  userId: string;
  state: string | null;
  code: string | null;
  error: string | null;
  requestUrl: string;
  now?: Date;
}): Promise<TikTokCallbackResult> {
  const now = input.now ?? new Date();
  if (!input.state || verifySignedOAuthState(input.state, input.userId, now) !== "ok") {
    log("oauth.callback.rejected", { userId: input.userId, outcome: "bad_state" });
    throw new TikTokFlowError("Tentativa expirada.", "tiktok-tentativa-expirada");
  }
  const consumed = await consumeTikTokOAuthState(input.state, input.userId);
  if (!consumed) {
    log("oauth.callback.rejected", { userId: input.userId, outcome: "state_not_found" });
    throw new TikTokFlowError("Tentativa expirada.", "tiktok-tentativa-expirada");
  }
  if (input.error || !input.code) {
    log("oauth.callback.cancelled", { userId: input.userId, outcome: input.error ? "error" : "no_code" });
    throw new TikTokFlowError("Autorização cancelada.", "tiktok-autorizacao-cancelada");
  }

  const { clientKey, clientSecret } = tiktokCredentials();
  let tokens;
  try {
    tokens = await exchangeTikTokCode({ clientKey, clientSecret, code: input.code, redirectUri: tiktokRedirectUri(input.requestUrl) }, now);
  } catch (error) {
    log("oauth.callback.exchange_failed", { userId: input.userId, code: error instanceof TikTokApiError ? error.code : "unknown" });
    throw new TikTokFlowError("Falha ao trocar o código.", "tiktok-oauth-falhou");
  }
  if (!tokens.scopes.includes("user.info.basic") || availableTikTokModes(tokens.scopes).length === 0) {
    log("oauth.callback.scopes_missing", { userId: input.userId, scopes: tokens.scopes.join(",") });
    // Nada é salvo: sem escopo de publicação a conta não serve para nada aqui.
    await revokeTikTokToken({ clientKey, clientSecret, accessToken: tokens.accessToken }).catch(() => undefined);
    throw new TikTokFlowError("Permissões ausentes.", "tiktok-permissoes-ausentes");
  }

  let profile: { displayName: string | null; avatarUrl: string | null; unionId: string | null } = { displayName: null, avatarUrl: null, unionId: null };
  try {
    const info = await getTikTokUserInfo(tokens.accessToken);
    if (info.openId && info.openId !== tokens.openId) throw new TikTokFlowError("Conta inconsistente.", "tiktok-oauth-falhou");
    profile = { displayName: info.displayName, avatarUrl: info.avatarUrl, unionId: info.unionId };
  } catch (error) {
    if (error instanceof TikTokFlowError) throw error;
    // Perfil é só exibição: a conexão segue mesmo sem ele.
  }
  let username: string | null = null;
  if (tokens.scopes.includes("video.publish")) {
    username = await queryTikTokCreatorInfo(tokens.accessToken).then((info) => info.username).catch(() => null);
  }

  const accountId = await upsertTikTokAccount({
    userId: input.userId,
    openId: tokens.openId,
    unionId: profile.unionId,
    displayName: profile.displayName,
    username,
    avatarUrl: profile.avatarUrl,
    accessTokenEncrypted: encryptSecret(tokens.accessToken),
    accessTokenExpiresAt: tokens.accessTokenExpiresAt,
    refreshTokenEncrypted: encryptSecret(tokens.refreshToken),
    refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
    scopes: tokens.scopes,
  });
  const missingScopes = ["video.publish", "video.upload"].filter((scope) => !tokens.scopes.includes(scope));
  log("oauth.callback.connected", { userId: input.userId, accountId, scopes: tokens.scopes.join(",") });
  return { accountId, returnTo: consumed.returnTo, missingScopes };
}

/** Renova quando faltar menos que isso para o access token vencer. */
const REFRESH_MARGIN_MS = 10 * 60_000;

export class TikTokAccountUnavailableError extends Error {
  constructor(message: string, readonly reason: "account_disconnected" | "token") {
    super(message);
    this.name = "TikTokAccountUnavailableError";
  }
}

/**
 * Access token válido da conta (renovando se preciso). Só no servidor.
 * Refresh token inválido/expirado → conta "Precisa reconectar".
 */
export async function getValidTikTokAccessToken(accountId: string, userId: string, options: { now?: Date; forceRefresh?: boolean } = {}): Promise<{ accessToken: string; scopes: string[]; openId: string }> {
  const now = options.now ?? new Date();
  const account = await getTikTokAccountTokens(accountId, userId);
  if (!account || !account.accessTokenEncrypted || !account.refreshTokenEncrypted || account.status === "revoked") {
    throw new TikTokAccountUnavailableError("A conta do TikTok foi desconectada. Conecte-a novamente para publicar.", "account_disconnected");
  }
  const fresh = account.accessTokenExpiresAt && account.accessTokenExpiresAt.getTime() - now.getTime() > REFRESH_MARGIN_MS;
  if (fresh && !options.forceRefresh && account.status === "connected") {
    return { accessToken: decryptSecret(account.accessTokenEncrypted), scopes: account.scopes, openId: account.openId };
  }
  if (account.refreshTokenExpiresAt && account.refreshTokenExpiresAt.getTime() <= now.getTime()) {
    await setTikTokAccountStatus(account.id, userId, "needs_reconnect", RECONNECT_TIKTOK_MESSAGE);
    throw new TikTokAccountUnavailableError(RECONNECT_TIKTOK_MESSAGE, "token");
  }
  const { clientKey, clientSecret } = tiktokCredentials();
  try {
    const refreshed = await refreshTikTokToken({ clientKey, clientSecret, refreshToken: decryptSecret(account.refreshTokenEncrypted) }, now);
    const saved = await saveRefreshedTikTokTokens({
      id: account.id,
      userId,
      previousRefreshTokenEncrypted: account.refreshTokenEncrypted,
      accessTokenEncrypted: encryptSecret(refreshed.accessToken),
      accessTokenExpiresAt: refreshed.accessTokenExpiresAt,
      refreshTokenEncrypted: encryptSecret(refreshed.refreshToken),
      refreshTokenExpiresAt: refreshed.refreshTokenExpiresAt,
      scopes: refreshed.scopes,
    });
    if (!saved) {
      // Outra execução renovou ao mesmo tempo: usa o que ela gravou.
      const again = await getTikTokAccountTokens(accountId, userId);
      if (again?.accessTokenEncrypted) return { accessToken: decryptSecret(again.accessTokenEncrypted), scopes: again.scopes, openId: again.openId };
    }
    log("token.refreshed", { accountId: account.id });
    return { accessToken: refreshed.accessToken, scopes: refreshed.scopes.length ? refreshed.scopes : account.scopes, openId: account.openId };
  } catch (error) {
    const classified = classifyTikTokError(error);
    if (classified.reason === "token" || (error instanceof TikTokApiError && ["invalid_grant", "invalid_request", "invalid_client"].includes(error.code))) {
      await setTikTokAccountStatus(account.id, userId, "needs_reconnect", RECONNECT_TIKTOK_MESSAGE);
      log("token.refresh_rejected", { accountId: account.id, code: error instanceof TikTokApiError ? error.code : null });
      throw new TikTokAccountUnavailableError(RECONNECT_TIKTOK_MESSAGE, "token");
    }
    throw error;
  }
}

export interface TikTokVerifyResult {
  status: TikTokAccountRecord["status"];
  message: string | null;
  creator: TikTokCreatorInfo | null;
}

/** "Verificar conexão": renova se preciso e consulta o TikTok de verdade. */
export async function verifyTikTokAccount(accountId: string, userId: string): Promise<TikTokVerifyResult> {
  try {
    const { accessToken, scopes } = await getValidTikTokAccessToken(accountId, userId);
    const info = await getTikTokUserInfo(accessToken);
    let creator: TikTokCreatorInfo | null = null;
    if (scopes.includes("video.publish")) creator = await queryTikTokCreatorInfo(accessToken).catch(() => null);
    await updateTikTokAccountProfile(accountId, userId, {
      displayName: info.displayName,
      avatarUrl: info.avatarUrl,
      username: creator?.username ?? null,
      scopes,
    });
    return { status: "connected", message: null, creator };
  } catch (error) {
    if (error instanceof TikTokAccountUnavailableError) return { status: error.reason === "account_disconnected" ? "revoked" : "needs_reconnect", message: error.message, creator: null };
    const classified = classifyTikTokError(error);
    if (classified.reason === "token" || classified.reason === "permission") {
      await setTikTokAccountStatus(accountId, userId, "needs_reconnect", classified.message);
      return { status: "needs_reconnect", message: classified.message, creator: null };
    }
    return { status: "connected", message: "Não foi possível confirmar com o TikTok agora. Tente de novo em instantes.", creator: null };
  }
}

/** Informações do criador para a tela de publicação (sempre consultadas na hora). */
export async function getCreatorInfoForAccount(accountId: string, userId: string): Promise<TikTokCreatorInfo> {
  const { accessToken } = await getValidTikTokAccessToken(accountId, userId);
  const creator = await queryTikTokCreatorInfo(accessToken);
  if (creator.username) await updateTikTokAccountProfile(accountId, userId, { username: creator.username, avatarUrl: creator.avatarUrl }).catch(() => undefined);
  return creator;
}

/** Desconectar: revoga no TikTok (melhor esforço) e apaga os tokens do Alilu. */
export async function disconnectTikTokAccount(accountId: string, userId: string): Promise<boolean> {
  const account = await getTikTokAccountForUser(accountId, userId);
  if (!account) return false;
  const tokens = await getTikTokAccountTokens(accountId, userId);
  if (tokens?.accessTokenEncrypted) {
    try {
      const { clientKey, clientSecret } = tiktokCredentials();
      await revokeTikTokToken({ clientKey, clientSecret, accessToken: decryptSecret(tokens.accessTokenEncrypted) });
    } catch {
      // Sem rede/credencial: os tokens são apagados mesmo assim.
    }
  }
  const cleared = await clearTikTokAccountTokens(accountId, userId);
  log("account.disconnected", { accountId });
  return cleared;
}
