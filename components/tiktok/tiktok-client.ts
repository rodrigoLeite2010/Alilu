"use client";

import { useEffect, useState } from "react";
import type { TikTokCreatorInfo, TikTokPostMode } from "@/lib/tiktok/tiktok-rules";

/** Conta TikTok como a API devolve para o navegador (nunca há token aqui). */
export interface ConnectedTikTokAccount {
  id: string;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  status: "connected" | "needs_reconnect" | "revoked";
  scopes: string[];
  modes: TikTokPostMode[];
  lastErrorSanitized: string | null;
  lastCheckedAt: string | null;
  accessTokenExpiresAt: string | null;
  refreshTokenExpiresAt: string | null;
  connectedAt: string;
}

export interface TikTokAccountsState {
  loaded: boolean;
  configured: boolean;
  /** false = app ainda não auditado pelo TikTok (publicação direta só "Somente eu"). */
  audited: boolean;
  accounts: ConnectedTikTokAccount[];
  requiredScopes: string[];
}

export async function fetchTikTokAccounts(): Promise<TikTokAccountsState> {
  try {
    const response = await fetch("/api/tiktok/accounts", { cache: "no-store" });
    if (!response.ok) return { loaded: true, configured: false, audited: false, accounts: [], requiredScopes: [] };
    const body = (await response.json()) as { configured?: boolean; audited?: boolean; accounts?: ConnectedTikTokAccount[]; requiredScopes?: string[] };
    return {
      loaded: true,
      configured: Boolean(body.configured),
      audited: Boolean(body.audited),
      accounts: body.accounts ?? [],
      requiredScopes: body.requiredScopes ?? [],
    };
  } catch {
    return { loaded: true, configured: false, audited: false, accounts: [], requiredScopes: [] };
  }
}

export function useTikTokAccounts(enabled = true): TikTokAccountsState {
  const [state, setState] = useState<TikTokAccountsState>({ loaded: false, configured: false, audited: false, accounts: [], requiredScopes: [] });
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchTikTokAccounts().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return state;
}

export type CreatorInfoState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; creator: TikTokCreatorInfo | null; directAvailable: boolean }
  | { status: "error"; message: string; reason: string | null };

/** creator_info consultado SEMPRE que a tela abre / a conta muda (diretriz do TikTok). */
export function useTikTokCreatorInfo(accountId: string | null): CreatorInfoState {
  const [state, setState] = useState<CreatorInfoState>({ status: "idle" });
  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setState({ status: "loading" });
        return fetch(`/api/tiktok/accounts/${accountId}/creator-info`, { cache: "no-store" });
      })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { creator?: TikTokCreatorInfo | null; directAvailable?: boolean; error?: string; reason?: string };
        if (cancelled) return;
        if (!response.ok) {
          setState({ status: "error", message: body.error ?? "Não foi possível consultar a conta do TikTok.", reason: body.reason ?? null });
          return;
        }
        setState({ status: "ready", creator: body.creator ?? null, directAvailable: Boolean(body.directAvailable) });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error", message: "Não foi possível consultar a conta do TikTok.", reason: null });
      });
    return () => {
      cancelled = true;
    };
  }, [accountId]);
  return accountId ? state : { status: "idle" };
}

export function tiktokConnectHref(returnPath: string): string {
  return `/api/tiktok/oauth/start?returnTo=${encodeURIComponent(returnPath)}`;
}

export function tiktokAccountLabel(account: Pick<ConnectedTikTokAccount, "username" | "displayName"> | null | undefined): string {
  if (!account) return "TikTok";
  if (account.username) return `@${account.username}`;
  return account.displayName ?? "Conta TikTok";
}
