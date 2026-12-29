"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { formatBytes } from "@/lib/base64/converters";
import { downloadBlob } from "@/lib/pdf/browser-download";
import { partLabel } from "@/lib/videos/split-parts";
import type { VideoPart } from "@/lib/videos/parts-queue";
import { zipVideos } from "@/lib/videos/parts-zip";
import { formatClipTime } from "./VideoClipTimeline";

const downloadClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-teal-700";

function statusText({ status, progress }: VideoPart) {
  switch (status) {
    case "waiting": return "Aguardando";
    case "processing": return `Processando (${progress}%)`;
    case "done": return "Concluída";
    case "error": return "Falhou";
    case "cancelled": return "Cancelada";
  }
}

interface Props {
  parts: VideoPart[];
  zipName: string;
  onRetry: (numbers: number[]) => void;
  onCancel: () => void;
}

export function VideoPartsPanel({ parts, zipName, onRetry, onCancel }: Props) {
  const panel = useRef<HTMLElement>(null);
  const [openPart, setOpenPart] = useState<number>();
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState("");
  const done = parts.filter(({ result }) => result);
  const cancelled = parts.filter(({ status }) => status === "cancelled");
  const running = parts.some(({ status }) => status === "waiting" || status === "processing");
  const progress = Math.round(parts.reduce((sum, part) => sum + part.progress, 0) / parts.length);

  useEffect(() => { void panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, []);

  // Os vídeos existem só nesta aba: avisa antes de fechar.
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);

  // Renderização longa no celular: sem isto a tela apaga e o processamento para.
  useEffect(() => {
    if (!running) return;
    let lock: WakeLockSentinel | undefined;
    let mounted = true;
    const acquire = async () => {
      if (document.hidden || !navigator.wakeLock || (lock && !lock.released)) return;
      const acquired = await navigator.wakeLock.request("screen").catch(() => undefined);
      if (!mounted) void acquired?.release();
      else lock = acquired;
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => { mounted = false; document.removeEventListener("visibilitychange", acquire); void lock?.release(); };
  }, [running]);

  async function downloadAll() {
    setZipping(true);
    setZipError("");
    try {
      downloadBlob(await zipVideos(done.flatMap(({ result }) => result ? [result] : [])), zipName);
    } catch (error) {
      setZipError(error instanceof Error && error.message.startsWith("As partes") ? error.message : "Não foi possível criar o ZIP. Baixe cada parte separadamente.");
    } finally {
      setZipping(false);
    }
  }

  return (
    <section ref={panel} className="min-w-0 scroll-mt-20 space-y-4 self-start rounded-xl border border-zinc-200 bg-white p-4 sm:p-5" aria-labelledby="editor-parts-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="editor-parts-heading" className="text-base font-semibold text-zinc-900">Partes do vídeo</h2>
          <p role="status" className="text-sm text-zinc-600">{done.length} de {parts.length} {parts.length === 1 ? "concluída" : "concluídas"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {running && <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>}
          {!running && cancelled.length > 0 && <Button type="button" onClick={() => onRetry(cancelled.map(({ number }) => number))}>Continuar</Button>}
          {!running && done.length > 1 && (
            <Button type="button" disabled={zipping} className="disabled:opacity-50" onClick={() => void downloadAll()}>
              <Icon name="download" className="size-4" />
              {zipping ? "Preparando ZIP…" : done.length === parts.length ? "Baixar todas (ZIP)" : `Baixar as ${done.length} prontas (ZIP)`}
            </Button>
          )}
        </div>
      </div>

      <progress className="h-2 w-full accent-teal-700" max={100} value={progress} aria-label="Andamento geral">{progress}%</progress>
      {zipError && <p role="alert" className="text-sm text-red-700">{zipError}</p>}

      <ul className="divide-y divide-zinc-200">
        {parts.map((part) => {
          const { number, status, result, error } = part;
          const label = partLabel(number);
          const open = openPart === number;
          return (
            <li key={number} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-zinc-900">{label}</h3>
                  <p className="text-xs tabular-nums text-zinc-600">
                    {statusText(part)} · {formatClipTime(part.end - part.start)}{result && ` · ${formatBytes(result.blob.size)}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result && (
                    <>
                      <Button type="button" variant="ghost" aria-expanded={open} aria-label={`${open ? "Fechar" : "Ver"} ${label}`}
                        onClick={() => setOpenPart(open ? undefined : number)}>{open ? "Fechar" : "Ver"}</Button>
                      <a href={result.url} download={result.name} aria-label={`Baixar ${label}`} className={downloadClass}>
                        <Icon name="download" className="size-4" /> Baixar
                      </a>
                    </>
                  )}
                  {status === "error" && <Button type="button" variant="secondary" aria-label={`Tentar ${label} novamente`} onClick={() => onRetry([number])}>Tentar novamente</Button>}
                </div>
              </div>
              {status === "processing" && <progress className="h-1.5 w-full accent-teal-700" max={100} value={part.progress} aria-label={`Andamento de ${label}`} />}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              {open && result && (
                <video src={result.url} controls playsInline aria-label={`Prévia de ${label}`} className="block max-h-[60vh] w-full rounded-lg bg-black object-contain" />
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-zinc-600">Os vídeos são gerados no seu dispositivo e ficam só nesta aba. Baixe antes de fechar a página ou de importar outro vídeo.</p>
    </section>
  );
}
