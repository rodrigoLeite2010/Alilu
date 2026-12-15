"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { destinationStatusLabel, type PublicationDestinationView } from "@/lib/facebook/destination-view";
import { EMPTY_TIKTOK_SETTINGS, type TikTokPostSettings } from "@/lib/tiktok/tiktok-rules";
import { TikTokPublishSettings, tiktokCaptionFrom, type TikTokSettingsValue } from "./TikTokPublishSettings";
import { useTikTokAccounts } from "./tiktok-client";

interface Loaded {
  destination: PublicationDestinationView;
  accountId: string | null;
  settings: TikTokPostSettings | null;
  captionOverride: string | null;
  post: { id: string; caption: string; status: string; scheduledAt: string | null; videoUrl: string | null };
}

/**
 * "Revisar e confirmar" um destino TikTok que aguarda a pessoa (ou que
 * falhou): mostra a prévia, consulta o creator_info de novo e exige novo
 * consentimento. Reenvia SOMENTE ao TikTok — Instagram e Facebook ficam
 * como estão.
 */
export function TikTokConfirmDestination({ destinationId }: { destinationId: string }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState<TikTokSettingsValue | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [scheduledInFuture, setScheduledInFuture] = useState(false);
  const accounts = useTikTokAccounts();

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/tiktok/destinations/${encodeURIComponent(destinationId)}`, { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as Loaded & { error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setError(body.error ?? "Não foi possível carregar a publicação.");
          return;
        }
        setData(body);
        setScheduledInFuture(body.post.scheduledAt ? new Date(body.post.scheduledAt).getTime() > Date.now() : false);
        setValue({
          // Privacidade volta vazia: a pessoa escolhe de novo, explicitamente.
          settings: { ...(body.settings ?? EMPTY_TIKTOK_SETTINGS), privacyLevel: null },
          consent: false,
          customCaption: Boolean(body.captionOverride),
          caption: body.captionOverride ?? "",
          hashtags: "",
        });
      })
      .catch(() => {
        if (!cancelled) setError("Não foi possível carregar a publicação.");
      });
    return () => {
      cancelled = true;
    };
  }, [destinationId]);

  const account = accounts.accounts.find((item) => item.id === data?.accountId) ?? null;

  async function submit(publishNow: boolean) {
    if (!data || !value || !account) return;
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch(`/api/tiktok/destinations/${encodeURIComponent(destinationId)}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: account.id,
          caption: tiktokCaptionFrom(value),
          settings: value.settings,
          consent: value.consent,
          publishNow,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { status?: string; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Não foi possível confirmar.");
      setResult({
        kind: "ok",
        text:
          body.status === "SENT_TO_INBOX"
            ? "Vídeo enviado ao app do TikTok. Abra a notificação no app para finalizar."
            : body.status === "PUBLISHED"
              ? "Publicado no TikTok."
              : publishNow
                ? "Enviado. O TikTok pode levar alguns minutos para processar o vídeo."
                : "Confirmado. O envio acontece no horário agendado.",
      });
    } catch (submitError) {
      setResult({ kind: "error", text: submitError instanceof Error ? submitError.message : "Não foi possível confirmar." });
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
  if (!data || !value || !accounts.loaded) return <p className="text-sm text-zinc-500">Carregando…</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-950">
        {data.post.videoUrl ? (
          <video src={data.post.videoUrl} controls playsInline className="mx-auto aspect-[9/16] max-h-[70vh] w-full max-w-sm bg-black object-contain" />
        ) : (
          <p className="p-6 text-sm text-zinc-300">Prévia indisponível.</p>
        )}
      </div>
      <aside className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4 text-sm">
        <p>
          Situação atual: <strong>{destinationStatusLabel(data.destination)}</strong>
        </p>
        {data.destination.error ? <p className="text-amber-800">{data.destination.error}</p> : null}
        {!account || account.status !== "connected" ? (
          <p className="text-amber-800">
            A conta do TikTok desta publicação precisa ser reconectada.{" "}
            <a className="font-medium underline" href="/api/tiktok/oauth/start?returnTo=%2Finstagram%2Fpainel%2Fcalendario">
              Reconectar TikTok
            </a>
          </p>
        ) : (
          <>
            <TikTokPublishSettings
              account={account}
              audited={accounts.audited}
              value={value}
              onChange={setValue}
              mainCaption={data.post.caption}
              disabled={busy}
              scheduling={scheduledInFuture}
            />
            <div className="grid gap-2">
              <Button type="button" disabled={busy || !value.consent} onClick={() => void submit(true)}>
                {busy ? "Enviando…" : "Confirmar e enviar agora"}
              </Button>
              {scheduledInFuture ? (
                <Button type="button" variant="secondary" disabled={busy || !value.consent} onClick={() => void submit(false)}>
                  Confirmar para o horário agendado
                </Button>
              ) : null}
            </div>
          </>
        )}
        {result ? (
          <p role={result.kind === "error" ? "alert" : "status"} className={result.kind === "error" ? "text-red-700" : "text-teal-800"}>
            {result.text}
          </p>
        ) : null}
        <a href="/instagram/painel/calendario" className="block text-xs font-medium text-zinc-700 underline">
          Voltar para Minhas publicações
        </a>
      </aside>
    </div>
  );
}
