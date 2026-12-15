"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  BLOCKED_DESTINATION_LABEL,
  DESTINATION_STATUS_CLASS,
  PLATFORM_LABEL,
  destinationStatusLabel,
  type PublicationDestinationView,
} from "@/lib/facebook/destination-view";
import { describePublishOutcome, retryPublicationDestination } from "@/lib/instagram/client/publication-api";

const SMALL = "min-h-8 px-2.5 py-1 text-xs";

interface AttemptRow {
  attemptedAt: string;
  outcome: string;
  errorSanitized: string | null;
}

const OUTCOME_LABEL: Record<string, string> = {
  success: "Publicado",
  failure: "Falhou",
  pending: "Aguardando a Meta",
  reconciled: "Verificado na Página",
  blocked: "Bloqueado antes do envio",
};

function reconnectHref(destination: PublicationDestinationView): string {
  return destination.platform === "tiktok"
    ? "/api/tiktok/oauth/start?returnTo=%2Finstagram%2Fpainel%2Fcalendario"
    : "/api/facebook/pages/oauth/start?returnTo=%2Finstagram%2Fpainel%2Fcalendario";
}

function describeRetry(destination: PublicationDestinationView, outcome: string): string {
  const network = PLATFORM_LABEL[destination.platform];
  if (outcome === "SENT_TO_INBOX") return "Vídeo enviado ao app do TikTok. Abra a notificação no app para finalizar e publicar.";
  if (outcome === "AWAITING_USER") return "Revise e confirme as configurações do TikTok.";
  if (outcome === "PROCESSING" && destination.platform === "tiktok") {
    return "Enviado. O TikTok pode levar alguns minutos para processar o vídeo; o status é atualizado automaticamente.";
  }
  return describePublishOutcome(outcome as "PUBLISHED" | "PROCESSING" | "RETRY_SCHEDULED").replace("Instagram", network);
}

/**
 * Resultado de CADA rede de uma publicação ("Instagram: Publicado —
 * Facebook: Falha — Reconectar Página"), com "Tentar novamente" que
 * reprocessa SOMENTE aquele destino (nunca o Instagram).
 */
export function PublicationDestinationsStatus({
  instagram,
  destinations,
  onDestinationChange,
}: {
  /** null = publicação sem Instagram ("somente Facebook"). */
  instagram: { label: string; className: string; username: string | null } | null;
  destinations: PublicationDestinationView[];
  onDestinationChange?: (destination: PublicationDestinationView) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notices, setNotices] = useState<Record<string, { kind: "ok" | "error"; text: string }>>({});
  const [attempts, setAttempts] = useState<Record<string, AttemptRow[] | "loading">>({});

  async function retry(destination: PublicationDestinationView) {
    setBusyId(destination.id);
    setNotices((current) => ({
      ...current,
      [destination.id]: { kind: "ok", text: destination.platform === "tiktok" ? "Conferindo o TikTok e tentando de novo…" : "Verificando a Página e tentando de novo…" },
    }));
    try {
      const outcome = (await retryPublicationDestination(destination.id)) as string;
      const status: PublicationDestinationView["status"] =
        outcome === "PUBLISHED" || outcome === "PROCESSING" || outcome === "SENT_TO_INBOX" || outcome === "AWAITING_USER" ? outcome : "SCHEDULED";
      const next: PublicationDestinationView = {
        ...destination,
        status,
        error: outcome === "PUBLISHED" || outcome === "SENT_TO_INBOX" ? null : destination.error,
        needsReconnect: false,
      };
      onDestinationChange?.(next);
      setNotices((current) => ({ ...current, [destination.id]: { kind: "ok", text: describeRetry(destination, outcome) } }));
    } catch (error) {
      setNotices((current) => ({
        ...current,
        [destination.id]: { kind: "error", text: error instanceof Error ? error.message : `Não foi possível publicar no ${PLATFORM_LABEL[destination.platform]}.` },
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAttempts(destinationId: string) {
    if (attempts[destinationId]) {
      setAttempts((current) => {
        const next = { ...current };
        delete next[destinationId];
        return next;
      });
      return;
    }
    setAttempts((current) => ({ ...current, [destinationId]: "loading" }));
    try {
      const response = await fetch(`/api/social/destinations/${destinationId}/attempts`, { cache: "no-store" });
      const body = response.ok ? ((await response.json()) as { attempts?: AttemptRow[] }) : { attempts: [] };
      setAttempts((current) => ({ ...current, [destinationId]: body.attempts ?? [] }));
    } catch {
      setAttempts((current) => ({ ...current, [destinationId]: [] }));
    }
  }

  return (
    <ul className="space-y-1 rounded-md bg-zinc-50 px-2 py-1.5 text-xs" aria-label="Resultado por rede social">
      {instagram ? (
        <li className="flex flex-wrap items-center gap-1">
          <span className="font-medium text-zinc-700">Instagram{instagram.username ? ` (@${instagram.username})` : ""}:</span>
          <span className={instagram.className}>{instagram.label}</span>
        </li>
      ) : null}
      {destinations.length === 0 ? (
        <li className="flex flex-wrap items-center gap-1">
          <span className="font-medium text-zinc-700">Facebook:</span>
          <span className="text-zinc-500">não selecionado</span>
        </li>
      ) : null}
      {destinations.map((destination) => {
        const notice = notices[destination.id];
        const list = attempts[destination.id];
        const canRetry = destination.status === "FAILED" || destination.status === "NEEDS_REVIEW";
        return (
          <li key={destination.id} className="space-y-1">
            <div className="flex flex-wrap items-center gap-1">
              <span className="font-medium text-zinc-700">
                {PLATFORM_LABEL[destination.platform]}
                {destination.accountName ? ` (${destination.accountName})` : ""}:
              </span>
              <span className={destination.blocked ? "text-red-700" : DESTINATION_STATUS_CLASS[destination.status]}>
                {destination.blocked ? BLOCKED_DESTINATION_LABEL : destinationStatusLabel(destination)}
                {destination.status === "PROCESSING" ? "…" : ""}
              </span>
              {destination.status === "PUBLISHED" && destination.externalUrl ? (
                <a href={destination.externalUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-800 underline">
                  {destination.platform === "tiktok" ? "Ver no TikTok" : "Ver publicação"}
                </a>
              ) : null}
            </div>
            {destination.platform === "tiktok" && destination.status === "PROCESSING" ? (
              <p className="text-zinc-500">O TikTok está processando o vídeo. Isso pode levar alguns minutos.</p>
            ) : null}
            {destination.status === "SENT_TO_INBOX" ? (
              <p className="text-violet-800">Abra a notificação no app do TikTok para revisar e publicar. O Alilu não publica por você nessa modalidade.</p>
            ) : null}
            {destination.error && destination.status !== "PUBLISHED" ? (
              <p className={destination.status === "SCHEDULED" ? "text-amber-700" : "text-red-700"}>{destination.error}</p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              {destination.needsReconnect ? (
                <Button
                  type="button"
                  variant="secondary"
                  className={`${SMALL} border-amber-300 bg-amber-50 text-amber-900`}
                  onClick={() => window.location.assign(reconnectHref(destination))}
                >
                  {destination.platform === "tiktok" ? "Reconectar TikTok" : "Reconectar Página"}
                </Button>
              ) : null}
              {destination.platform === "tiktok" && (destination.status === "AWAITING_USER" || (destination.status === "FAILED" && !destination.needsReconnect)) ? (
                <a
                  href={`/instagram/tiktok/confirmar?destino=${encodeURIComponent(destination.id)}`}
                  className={`${SMALL} inline-flex items-center rounded-md border border-zinc-300 bg-white font-medium text-zinc-900`}
                >
                  Revisar e confirmar
                </a>
              ) : null}
              {canRetry ? (
                <Button type="button" variant="secondary" className={SMALL} disabled={busyId !== null} onClick={() => void retry(destination)}>
                  {busyId === destination.id ? "Tentando…" : "Tentar novamente"}
                </Button>
              ) : null}
              {destination.attemptsCount > 0 || destination.status !== "SCHEDULED" ? (
                <Button type="button" variant="ghost" className={SMALL} onClick={() => void toggleAttempts(destination.id)}>
                  {list ? "Ocultar tentativas" : "Tentativas"}
                </Button>
              ) : null}
            </div>
            {notice ? (
              <p role={notice.kind === "error" ? "alert" : "status"} className={notice.kind === "error" ? "text-red-700" : "text-teal-700"}>
                {notice.text}
              </p>
            ) : null}
            {list === "loading" ? <p className="text-zinc-500">Carregando…</p> : null}
            {Array.isArray(list) ? (
              list.length === 0 ? (
                <p className="text-zinc-500">Nenhuma tentativa registrada.</p>
              ) : (
                <ol className="space-y-0.5 pl-3 text-zinc-600">
                  {list.map((attempt, index) => (
                    <li key={`${attempt.attemptedAt}-${index}`}>
                      {new Date(attempt.attemptedAt).toLocaleString("pt-BR")} — {OUTCOME_LABEL[attempt.outcome] ?? attempt.outcome}
                      {attempt.errorSanitized ? `: ${attempt.errorSanitized}` : ""}
                    </li>
                  ))}
                </ol>
              )
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
