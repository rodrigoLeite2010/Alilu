import "server-only";
import { createHash } from "node:crypto";
import { getDb } from "@/lib/db/client";

/**
 * Acesso ao banco das contas TikTok conectadas (tiktok_accounts) e das
 * tentativas OAuth (tiktok_oauth_states). Toda consulta é filtrada pelo
 * user_id da sessão: um usuário nunca lê nem usa a conta de outro.
 * Os tokens só saem daqui cifrados (a camada de serviço decifra no servidor).
 */

export type TikTokAccountStatus = "connected" | "needs_reconnect" | "revoked";

export interface TikTokAccountRecord {
  id: string;
  userId: string;
  openId: string;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  scopes: string[];
  status: TikTokAccountStatus;
  hasToken: boolean;
  accessTokenExpiresAt: string | null;
  refreshTokenExpiresAt: string | null;
  lastErrorSanitized: string | null;
  lastCheckedAt: string | null;
  lastRefreshedAt: string | null;
  connectedAt: string;
}

export interface TikTokAccountTokens {
  id: string;
  userId: string;
  openId: string;
  status: TikTokAccountStatus;
  accessTokenEncrypted: string | null;
  accessTokenExpiresAt: Date | null;
  refreshTokenEncrypted: string | null;
  refreshTokenExpiresAt: Date | null;
  scopes: string[];
}

const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null);
const splitScopes = (value: unknown) =>
  String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function mapAccount(row: Record<string, unknown>): TikTokAccountRecord {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    openId: row.open_id as string,
    displayName: (row.display_name as string | null) ?? null,
    username: (row.username as string | null) ?? null,
    avatarUrl: (row.avatar_url as string | null) ?? null,
    scopes: splitScopes(row.scopes),
    status: row.status as TikTokAccountStatus,
    hasToken: Boolean(row.access_token_encrypted && row.refresh_token_encrypted),
    accessTokenExpiresAt: iso(row.access_token_expires_at),
    refreshTokenExpiresAt: iso(row.refresh_token_expires_at),
    lastErrorSanitized: (row.last_error_sanitized as string | null) ?? null,
    lastCheckedAt: iso(row.last_checked_at),
    lastRefreshedAt: iso(row.last_refreshed_at),
    connectedAt: iso(row.connected_at) as string,
  };
}

export async function listTikTokAccountsForUser(userId: string): Promise<TikTokAccountRecord[]> {
  const db = getDb();
  const rows = await db`select * from tiktok_accounts where user_id = ${userId} order by connected_at asc`;
  return rows.map(mapAccount);
}

export async function getTikTokAccountForUser(id: string, userId: string): Promise<TikTokAccountRecord | null> {
  const db = getDb();
  const rows = await db`select * from tiktok_accounts where id = ${id} and user_id = ${userId}`;
  return rows[0] ? mapAccount(rows[0]) : null;
}

export async function getTikTokAccountTokens(id: string, userId: string): Promise<TikTokAccountTokens | null> {
  const db = getDb();
  const rows = await db`
    select id, user_id, open_id, status, access_token_encrypted, access_token_expires_at,
      refresh_token_encrypted, refresh_token_expires_at, scopes
    from tiktok_accounts where id = ${id} and user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id as string,
    userId: row.user_id as string,
    openId: row.open_id as string,
    status: row.status as TikTokAccountStatus,
    accessTokenEncrypted: (row.access_token_encrypted as string | null) ?? null,
    accessTokenExpiresAt: row.access_token_expires_at ? new Date(row.access_token_expires_at as string) : null,
    refreshTokenEncrypted: (row.refresh_token_encrypted as string | null) ?? null,
    refreshTokenExpiresAt: row.refresh_token_expires_at ? new Date(row.refresh_token_expires_at as string) : null,
    scopes: splitScopes(row.scopes),
  };
}

export interface UpsertTikTokAccountInput {
  userId: string;
  openId: string;
  unionId: string | null;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  accessTokenEncrypted: string;
  accessTokenExpiresAt: Date;
  refreshTokenEncrypted: string;
  refreshTokenExpiresAt: Date;
  scopes: string[];
}

/** Conectar/reconectar: (user_id, open_id) único — reconectar atualiza a MESMA linha. */
export async function upsertTikTokAccount(input: UpsertTikTokAccountInput): Promise<string> {
  const db = getDb();
  const rows = await db`
    insert into tiktok_accounts (user_id, open_id, union_id, display_name, username, avatar_url,
      access_token_encrypted, access_token_expires_at, refresh_token_encrypted, refresh_token_expires_at,
      scopes, status, last_error_sanitized, last_checked_at, last_refreshed_at, connected_at, updated_at)
    values (${input.userId}, ${input.openId}, ${input.unionId}, ${input.displayName}, ${input.username}, ${input.avatarUrl},
      ${input.accessTokenEncrypted}, ${input.accessTokenExpiresAt.toISOString()}, ${input.refreshTokenEncrypted},
      ${input.refreshTokenExpiresAt.toISOString()}, ${input.scopes.join(",")}, 'connected', null, now(), now(), now(), now())
    on conflict (user_id, open_id) do update set
      union_id = excluded.union_id,
      display_name = coalesce(excluded.display_name, tiktok_accounts.display_name),
      username = coalesce(excluded.username, tiktok_accounts.username),
      avatar_url = coalesce(excluded.avatar_url, tiktok_accounts.avatar_url),
      access_token_encrypted = excluded.access_token_encrypted,
      access_token_expires_at = excluded.access_token_expires_at,
      refresh_token_encrypted = excluded.refresh_token_encrypted,
      refresh_token_expires_at = excluded.refresh_token_expires_at,
      scopes = excluded.scopes,
      status = 'connected', last_error_sanitized = null, last_checked_at = now(), last_refreshed_at = now(),
      connected_at = now(), updated_at = now()
    returning id
  `;
  return rows[0].id as string;
}

/**
 * Grava tokens renovados. Condicionado ao refresh token ANTIGO: se duas
 * execuções renovarem ao mesmo tempo, só a primeira grava (a outra relê).
 */
export async function saveRefreshedTikTokTokens(input: {
  id: string;
  userId: string;
  previousRefreshTokenEncrypted: string;
  accessTokenEncrypted: string;
  accessTokenExpiresAt: Date;
  refreshTokenEncrypted: string;
  refreshTokenExpiresAt: Date;
  scopes: string[];
}): Promise<boolean> {
  const db = getDb();
  const rows = await db`
    update tiktok_accounts set
      access_token_encrypted = ${input.accessTokenEncrypted},
      access_token_expires_at = ${input.accessTokenExpiresAt.toISOString()},
      refresh_token_encrypted = ${input.refreshTokenEncrypted},
      refresh_token_expires_at = ${input.refreshTokenExpiresAt.toISOString()},
      scopes = case when ${input.scopes.length > 0} then ${input.scopes.join(",")} else scopes end,
      status = 'connected', last_error_sanitized = null, last_refreshed_at = now(), updated_at = now()
    where id = ${input.id} and user_id = ${input.userId} and refresh_token_encrypted = ${input.previousRefreshTokenEncrypted}
    returning id
  `;
  return rows.length > 0;
}

export async function setTikTokAccountStatus(id: string, userId: string, status: TikTokAccountStatus, message: string | null): Promise<void> {
  const db = getDb();
  await db`
    update tiktok_accounts set status = ${status}, last_error_sanitized = ${message}, last_checked_at = now(), updated_at = now()
    where id = ${id} and user_id = ${userId}
  `;
}

export async function updateTikTokAccountProfile(
  id: string,
  userId: string,
  profile: { displayName?: string | null; username?: string | null; avatarUrl?: string | null; scopes?: string[] },
): Promise<void> {
  const db = getDb();
  await db`
    update tiktok_accounts set
      display_name = coalesce(${profile.displayName ?? null}, display_name),
      username = coalesce(${profile.username ?? null}, username),
      avatar_url = coalesce(${profile.avatarUrl ?? null}, avatar_url),
      scopes = coalesce(${profile.scopes ? profile.scopes.join(",") : null}, scopes),
      status = 'connected', last_error_sanitized = null, last_checked_at = now(), updated_at = now()
    where id = ${id} and user_id = ${userId}
  `;
}

/** Desconectar: apaga os tokens (a linha fica para o histórico das publicações). */
export async function clearTikTokAccountTokens(id: string, userId: string): Promise<boolean> {
  const db = getDb();
  const rows = await db`
    update tiktok_accounts set access_token_encrypted = null, refresh_token_encrypted = null,
      access_token_expires_at = null, refresh_token_expires_at = null,
      status = 'revoked', last_error_sanitized = null, updated_at = now()
    where id = ${id} and user_id = ${userId}
    returning id
  `;
  return rows.length > 0;
}

/** Webhook authorization.removed: a autorização foi removida no próprio TikTok. */
export async function markTikTokOpenIdRevoked(openId: string): Promise<number> {
  const db = getDb();
  const rows = await db`
    update tiktok_accounts set status = 'needs_reconnect',
      access_token_encrypted = null, refresh_token_encrypted = null,
      access_token_expires_at = null, refresh_token_expires_at = null,
      last_error_sanitized = 'A autorização do Alilu foi removida no TikTok. Reconecte a conta.', updated_at = now()
    where open_id = ${openId} and status = 'connected'
    returning id
  `;
  return rows.length;
}

// ---------------------------------------------------------------------------
// OAuth state (CSRF): só o hash, uso único, expiração curta
// ---------------------------------------------------------------------------

export function hashTikTokState(state: string): string {
  return createHash("sha256").update(state).digest("hex");
}

export async function createTikTokOAuthState(input: { userId: string; state: string; returnTo: string | null; expiresAt: Date }): Promise<void> {
  const db = getDb();
  await db`
    insert into tiktok_oauth_states (user_id, state_hash, return_to, expires_at)
    values (${input.userId}, ${hashTikTokState(input.state)}, ${input.returnTo}, ${input.expiresAt.toISOString()})
  `;
  // Limpeza oportunista das tentativas antigas DESTE usuário (sem cron novo).
  await db`delete from tiktok_oauth_states where user_id = ${input.userId} and created_at < now() - interval '1 day'`;
}

/** Consome o state ATOMICAMENTE (uso único). Devolve o caminho de retorno ou null se inválido/expirado/já usado. */
export async function consumeTikTokOAuthState(state: string, userId: string): Promise<{ returnTo: string | null } | null> {
  const db = getDb();
  const rows = await db`
    update tiktok_oauth_states set consumed_at = now()
    where state_hash = ${hashTikTokState(state)} and user_id = ${userId}
      and consumed_at is null and expires_at > now()
    returning return_to
  `;
  return rows[0] ? { returnTo: (rows[0].return_to as string | null) ?? null } : null;
}
