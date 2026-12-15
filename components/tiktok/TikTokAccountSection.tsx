"use client";

import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/instagram/ConfirmDialog";
import { TIKTOK_MODE_LABEL } from "@/lib/tiktok/tiktok-rules";
import { fetchTikTokAccounts, tiktokAccountLabel, tiktokConnectHref, type ConnectedTikTokAccount, type TikTokAccountsState } from "./tiktok-client";

const STATUS_LABEL: Record<ConnectedTikTokAccount["status"], string> = {
  connected: "Conta conectada ✓",
  needs_reconnect: "Precisa reconectar",
  revoked: "Desconectada",
};

const CONNECT_HREF = tiktokConnectHref("/instagram/painel");

/**
 * "Contas conectadas → TikTok": conectar, ver a conta (nome/foto),
 * verificar a conexão, reconectar e desconectar. Mesmo padrão visual da
 * seção do Facebook. Nenhum token chega ao navegador. Com a integração
 * desligada (TIKTOK_ENABLED), a seção não aparece.
 */
export function TikTokAccountSection() {
  const [state, setState] = useState<TikTokAccountsState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<ConnectedTikTokAccount | null>(null);

  const load = useCallback(async () => setState(await fetchTikTokAccounts()), []);

  useEffect(() => {
    let cancelled = false;
    fetchTikTokAccounts().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function verify(account: ConnectedTikTokAccount) {
    setBusy(account.id);
    try {
      const response = await fetch(`/api/tiktok/accounts/${account.id}/verify`, { method: "POST" });
      const body = (await response.json().catch(() => ({}))) as { status?: string; message?: string | null; error?: string };
      setMessage((current) => ({
        ...current,
        [account.id]: !response.ok ? body.error ?? "Falha ao verificar." : body.status === "connected" ? body.message ?? "Conexão válida." : body.message ?? "Precisa reconectar.",
      }));
      await load();
    } finally {
      setBusy(null);
    }
  }

  async function disconnect(account: ConnectedTikTokAccount) {
    setBusy(account.id);
    try {
      const response = await fetch(`/api/tiktok/accounts/${account.id}`, { method: "DELETE" });
      const body = (await response.json().catch(() => ({}))) as { pendingPublications?: number };
      if (!response.ok) throw new Error();
      setConfirm(null);
      if (body.pendingPublications) {
        setMessage((current) => ({
          ...current,
          [account.id]: `${body.pendingPublications} publicação(ões) agendada(s) para esta conta vão pedir reconexão.`,
        }));
      }
      await load();
    } catch {
      setMessage((current) => ({ ...current, [account.id]: "Não foi possível desconectar agora." }));
    } finally {
      setBusy(null);
    }
  }

  if (!state || !state.configured) return null;

  return (
    <section className="space-y-3" aria-labelledby="tiktok-accounts-title">
      <h2 id="tiktok-accounts-title" className="text-sm font-semibold text-zinc-900">TikTok</h2>
      {!state.audited ? (
        <p className="text-xs text-zinc-500">
          O Alilu ainda está em análise pelo TikTok: até a aprovação, a publicação direta só pode ser privada (Somente eu).
        </p>
      ) : null}
      {state.accounts.length > 0 ? (
        <ul className="space-y-3">
          {state.accounts.map((account) => (
            <li key={account.id} className={`rounded-md border px-4 py-3 ${account.status === "connected" ? "border-zinc-200" : "border-amber-200 bg-amber-50"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {account.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- avatar do TikTok (URL externa assinada)
                    <img src={account.avatarUrl} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
                  ) : null}
                  <p className="text-sm text-zinc-800">
                    <strong>{account.displayName ?? tiktokAccountLabel(account)}</strong>
                    {account.username ? <span className="text-zinc-500"> @{account.username}</span> : null}
                  </p>
                </div>
                <span className={`text-xs ${account.status === "connected" ? "text-teal-700" : "text-amber-900"}`}>{STATUS_LABEL[account.status]}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-600">
                {account.modes.length > 0 ? `Disponível: ${account.modes.map((mode) => TIKTOK_MODE_LABEL[mode]).join(" · ")}` : "Sem permissão de envio de vídeos."}
              </p>
              {account.status !== "connected" && account.lastErrorSanitized ? <p className="mt-1 text-xs text-amber-900">{account.lastErrorSanitized}</p> : null}
              {message[account.id] ? <p role="status" className="mt-1 text-xs text-zinc-700">{message[account.id]}</p> : null}
              <div className="mt-2 flex flex-wrap items-center gap-4">
                {account.status === "connected" ? (
                  <>
                    <button type="button" className="text-sm font-medium text-teal-800 underline" disabled={busy !== null} onClick={() => void verify(account)}>
                      {busy === account.id ? "Verificando…" : "Verificar conexão"}
                    </button>
                    <a className="text-sm font-medium text-zinc-800 underline" href={CONNECT_HREF}>
                      Reconectar
                    </a>
                    <button type="button" className="text-sm font-medium text-red-700 underline" disabled={busy !== null} onClick={() => setConfirm(account)}>
                      Desconectar
                    </button>
                  </>
                ) : (
                  <a className="text-sm font-medium text-zinc-900 underline" href={CONNECT_HREF}>
                    Reconectar TikTok
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <a className="flex w-full justify-center rounded-md border border-zinc-300 bg-zinc-50 px-4 py-3 text-sm font-semibold text-zinc-900" href={CONNECT_HREF}>
        {state.accounts.length > 0 ? "+ Conectar outra conta do TikTok" : "Conectar TikTok"}
      </a>
      <details className="text-xs text-zinc-500">
        <summary className="cursor-pointer">Permissões necessárias</summary>
        <p className="mt-1">
          O TikTok vai pedir: {state.requiredScopes.join(", ")}. O Alilu usa só o seu perfil básico (nome e foto) e envia apenas os vídeos que
          você escolher, com a sua confirmação. Sua senha do TikTok nunca passa pelo Alilu.
        </p>
      </details>
      <ConfirmDialog
        open={confirm !== null}
        title={`Desconectar ${confirm ? tiktokAccountLabel(confirm) : "a conta"} do TikTok?`}
        description="Agendamentos para esta conta vão pedir reconexão. O que já foi publicado continua no TikTok."
        confirmLabel="Desconectar"
        destructive
        busy={busy !== null}
        onConfirm={() => confirm && void disconnect(confirm)}
        onClose={() => setConfirm(null)}
      />
    </section>
  );
}
