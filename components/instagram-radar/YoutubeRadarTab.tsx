"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatInTimeZone } from "@/lib/instagram/schedule-time";
import type { VideoQueueStatus } from "@/lib/video-queue/types";
import type { YoutubeRadarDashboard, YoutubeVisibility } from "@/lib/youtube-radar/types";

const feedback: Record<string, string> = {
  connected: "Canal do YouTube conectado.",
  cancelled: "A autorização foi cancelada ou expirou.",
  failed: "Não foi possível conectar o canal. Confira a autorização do Google e tente novamente.",
  "wrong-channel": "Selecione o mesmo canal já vinculado a este Radar.",
  "in-use": "Este canal já está vinculado a outro Radar.",
};
const visibilityLabels: Record<YoutubeVisibility, string> = { private: "Privado", unlisted: "Não listado", public: "Público" };

async function fetchDashboard(endpoint: string): Promise<YoutubeRadarDashboard | null> {
  try {
    const response = await fetch(endpoint, { cache: "no-store" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export function YoutubeRadarTab({ radarId, connectionResult, status, timezone, requireCaption }: {
  radarId: string; connectionResult?: string; status: VideoQueueStatus; timezone: string; requireCaption: boolean;
}) {
  const endpoint = `/api/instagram-radars/${radarId}/youtube`;
  const [data, setData] = useState<YoutubeRadarDashboard | null>(null);
  const [message, setMessage] = useState(connectionResult ? feedback[connectionResult] ?? "" : "");
  const [loadError, setLoadError] = useState("");
  const [links, setLinks] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [splitLongVideo, setSplitLongVideo] = useState(true);
  const [visibility, setVisibility] = useState<YoutubeVisibility>("private");
  const [audience, setAudience] = useState("");
  const [busy, setBusy] = useState(false);
  const applyDashboard = useCallback((result: YoutubeRadarDashboard | null) => {
    if (result) {
      setData(result);
      setLoadError("");
    } else {
      setLoadError("Não foi possível carregar a fila do YouTube.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => fetchDashboard(endpoint).then((result) => {
      if (!cancelled) applyDashboard(result);
    });
    void refresh();
    const timer = setInterval(() => void refresh(), 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [applyDashboard, endpoint]);

  async function change(body: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível atualizar a fila.");
      if (body.action === "add") {
        setMessage(`${result.added} vídeo(s) adicionado(s). Links repetidos são ignorados.`);
        setLinks("");
        setAuthorized(false);
      } else if (body.action === "publish_all") {
        setMessage(result.queued ? `${result.queued} vídeo(s) com prioridade na fila do YouTube.` : "Nenhum vídeo elegível para enviar agora.");
      } else if (body.action === "disconnect") {
        setMessage("YouTube desconectado.");
      } else {
        setMessage(body.action === "retry" ? "Vídeo devolvido à fila." : "Legenda atualizada.");
      }
      applyDashboard(await fetchDashboard(endpoint));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível atualizar a fila.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <p className="text-sm text-zinc-600">{loadError || "Carregando fila do YouTube…"}</p>;
  if (!data.configured) return <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">A conexão com o YouTube ainda precisa ser configurada no Alilu.</p>;
  const channel = data.channel;
  const connected = channel && !channel.disconnected;
  const archived = status === "ARCHIVED";
  const eligible = data.jobs.filter((job) => job.status === "QUEUED" && (!requireCaption || job.caption)).length;
  return (
    <section aria-label="Publicação no YouTube" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Publicação no YouTube</h2>
          {channel && <p className="text-sm text-zinc-600">Canal <strong>{channel.title}</strong>{channel.disconnected ? " · Desconectado" : channel.needsReconnect ? " · Reconexão necessária" : ""}</p>}
        </div>
        {!archived && (
          <div className="flex flex-wrap gap-2">
            {(!connected || channel.needsReconnect) &&
              <a href={`${endpoint}/connect`} className="inline-flex min-h-11 items-center rounded-md bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-primary-dark">{channel && (connected || data.jobs.length > 0) ? "Reconectar YouTube" : "Conectar YouTube"}</a>}
            {connected && (
              <Button type="button" variant="secondary" disabled={busy} onClick={() => {
                if (window.confirm(`Desconectar o canal “${channel.title}” deste Radar? Os envios pendentes vão aguardar uma reconexão.`)) {
                  void change({ action: "disconnect", confirmed: true, channelId: channel.id });
                }
              }}>Desconectar YouTube</Button>
            )}
          </div>
        )}
      </div>
      {(message || loadError) && <p role="status" className="rounded-md bg-zinc-100 p-3 text-sm">{loadError || message}</p>}
      {connected && data.uploadPause && (
        <p role="status" className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
          {data.uploadPause.reason} Os vídeos aguardam na fila. Nova tentativa a partir de {formatInTimeZone(data.uploadPause.until, timezone)}.
        </p>
      )}
      {connected && !archived && (
        <form className="space-y-3 rounded-md border border-zinc-200 p-4" onSubmit={(event) => {
          event.preventDefault();
          if (!busy && authorized && audience) void change({ action: "add", links, authorized, visibility, madeForKids: audience === "kids", splitLongVideo });
        }}>
          <label className="block text-sm font-medium">
            Links de vídeos ou Shorts do YouTube
            <textarea rows={4} required maxLength={65_536} value={links} onChange={(event) => setLinks(event.target.value)} className="mt-1 block w-full rounded-md border border-zinc-300 p-2" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Visibilidade
              <select value={visibility} onChange={(event) => setVisibility(event.target.value as YoutubeVisibility)} className="mt-1 block w-full rounded-md border border-zinc-300 p-2">
                {Object.entries(visibilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">
              Público
              <select required value={audience} onChange={(event) => setAudience(event.target.value)} className="mt-1 block w-full rounded-md border border-zinc-300 p-2">
                <option value="">Selecione o público</option>
                <option value="general">Não é conteúdo para crianças</option>
                <option value="kids">É conteúdo para crianças</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={authorized} onChange={(event) => setAuthorized(event.target.checked)} />Tenho autorização para baixar e publicar estes vídeos.</label>
          <label className="flex items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" checked={splitLongVideo} onChange={(event) => setSplitLongVideo(event.target.checked)} />
            Dividir vídeos acima do limite do Radar em partes de até 30 minutos e 100 MB
          </label>
          <p className="text-sm text-zinc-600">{status === "ACTIVE" ? "A fila segue a programação e as regras de legenda do Radar." : status === "PAUSED" ? "Retome o Radar para publicar." : "Ative o Radar para publicar pela programação."}</p>
          <Button type="submit" disabled={busy || !links.trim() || !authorized || !audience}>Adicionar à fila</Button>
        </form>
      )}
      {connected && !archived && (
        <div className="space-y-1">
          <Button type="button" variant="secondary" disabled={busy || !eligible || channel.needsReconnect || status === "PAUSED"} onClick={() => {
            const when = data.uploadPause ? "quando o YouTube liberar a fila" : "agora";
            if (window.confirm(`Enviar ${eligible} vídeo(s) para o canal “${channel.title}” ${when}, fora da programação?`)) {
              void change({ action: "publish_all", confirmed: true });
            }
          }}>{data.uploadPause ? "Priorizar envios na fila" : "Publicar todos agora"}</Button>
          {requireCaption && <p className="text-sm text-zinc-600">Vídeos sem legenda revisada aguardam edição.</p>}
        </div>
      )}
      <ul className="space-y-2">
        {data.jobs.map((job) => (
          <li key={job.id} className="space-y-2 rounded-md border border-zinc-200 p-3 text-sm">
            <p className="font-medium">
              <a href={`https://www.youtube.com/watch?v=${job.sourceVideoId}`} target="_blank" rel="noreferrer" className="text-teal-800 underline">{job.title ?? job.sourceVideoId}</a>
            </p>
            <p className="text-zinc-700">
              {job.partCount > 1 && `Parte ${job.partNumber} de ${job.partCount} · `}
              {job.status === "PUBLISHED" ? "Enviado ao YouTube" : job.status === "RUNNING" ? "Enviando…" : job.status === "FAILED" ? "Falha" : data.uploadPause ? "Aguardando liberação do YouTube" : job.publishNow ? "Na fila de envio imediato" : "Na fila da programação"}
              {" · "}{visibilityLabels[job.publishedVisibility ?? job.visibility]}
            </p>
            {job.error && <p className="text-red-800">{job.error}</p>}
            {job.publishedVideoId && <a href={`https://studio.youtube.com/video/${job.publishedVideoId}/edit`} target="_blank" rel="noreferrer" className="text-teal-800 underline">Ver no YouTube Studio</a>}
            {connected && !archived && job.status === "FAILED" && <Button type="button" variant="secondary" disabled={busy} onClick={() => void change({ action: "retry", itemId: job.id })}>Reprocessar</Button>}
            {connected && !archived && job.canSplit && <Button type="button" variant="secondary" disabled={busy} onClick={() => {
              if (window.confirm("Dividir este vídeo em partes e devolver à fila do YouTube? Cada parte será uma publicação separada.")) {
                void change({ action: "retry", itemId: job.id, splitLongVideo: true });
              }
            }}>Dividir e reprocessar</Button>}
            {connected && !archived && job.status === "QUEUED" && (
              <details>
                <summary className="cursor-pointer font-medium">{job.caption ? "Editar legenda" : "Adicionar legenda"}</summary>
                <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const caption = new FormData(event.currentTarget).get("caption");
                  if (!busy) void change({ action: "caption", itemId: job.id, caption });
                }}>
                  <textarea aria-label="Legenda do vídeo" name="caption" defaultValue={job.caption ?? ""} maxLength={2200} rows={2} className="grow rounded-md border border-zinc-300 p-2" />
                  <Button type="submit" variant="secondary" disabled={busy}>Salvar legenda</Button>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
