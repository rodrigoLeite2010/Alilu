"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { editVideo, VideoEditError } from "@/lib/videos/edit-video";
import { formatClipTime, VideoClipTimeline, type ClipRange } from "./VideoClipTimeline";

interface Clip extends ClipRange {
  id: number;
}

interface Download {
  url: string;
  name: string;
}

const disabledClass = "disabled:cursor-not-allowed disabled:opacity-50";
const downloadClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-teal-700";

export function VideoClipEditor() {
  const [source, setSource] = useState<{ file: File; url: string }>();
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [downloads, setDownloads] = useState<Record<number, Download>>({});
  const [exporting, setExporting] = useState<{ id: number; progress: number } | null>(null);
  const [exportError, setExportError] = useState<{ id: number; message: string } | null>(null);
  const [videoError, setVideoError] = useState("");

  const player = useRef<HTMLVideoElement>(null);
  const finishPreviewAt = useRef<number | null>(null);
  const nextClipId = useRef(1);
  const exportJob = useRef<AbortController | null>(null);
  const downloadUrls = useRef(new Map<number, string>());

  useEffect(() => {
    const urls = downloadUrls.current;
    return () => {
      exportJob.current?.abort();
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (source) return () => URL.revokeObjectURL(source.url);
  }, [source]);

  const selection = start !== null && end !== null && end > start ? { start, end } : null;

  function clearSelection() {
    setEditingId(null);
    setStart(null);
    setEnd(null);
  }

  function selectFile(file?: File) {
    for (const url of downloadUrls.current.values()) URL.revokeObjectURL(url);
    downloadUrls.current.clear();
    setDownloads({});
    setClips([]);
    nextClipId.current = 1;
    finishPreviewAt.current = null;
    clearSelection();
    setPosition(0);
    setDuration(0);
    setVideoError("");
    setExportError(null);
    setSource(file ? { file, url: URL.createObjectURL(file) } : undefined);
  }

  function seek(time: number) {
    const video = player.current;
    if (!video || !duration) return;
    const target = Math.min(duration, Math.max(0, time));
    finishPreviewAt.current = null;
    video.pause();
    video.currentTime = target;
    setPosition(target);
  }

  function mark(boundary: "start" | "end") {
    const video = player.current;
    if (!video) return;
    const currentTime = Math.min(duration, Math.max(0, video.currentTime));
    seek(currentTime);
    if (boundary === "start") setStart(currentTime);
    else setEnd(currentTime);
  }

  function preview(range: ClipRange) {
    const video = player.current;
    if (!video) return;
    video.currentTime = range.start;
    setPosition(range.start);
    finishPreviewAt.current = range.end;
    void video.play().catch(() => { finishPreviewAt.current = null; });
  }

  function discardDownload(id: number) {
    const url = downloadUrls.current.get(id);
    if (url) URL.revokeObjectURL(url);
    downloadUrls.current.delete(id);
    setDownloads((previous) => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
    setExportError((previous) => previous?.id === id ? null : previous);
  }

  function saveClip() {
    if (!selection) return;
    if (editingId === null) {
      const id = nextClipId.current++;
      setClips((previous) => [...previous, { id, ...selection }]);
    } else {
      discardDownload(editingId);
      setClips((previous) => previous.map((clip) => clip.id === editingId ? { id: editingId, ...selection } : clip));
    }
    clearSelection();
  }

  async function exportClip(clip: Clip) {
    if (!source || exportJob.current) return;
    const job = new AbortController();
    exportJob.current = job;
    setExporting({ id: clip.id, progress: 0 });
    setExportError(null);

    try {
      const result = await editVideo({
        file: source.file,
        start: clip.start,
        end: clip.end,
        signal: job.signal,
        onProgress: (progress) => setExporting({ id: clip.id, progress: Math.round(progress * 100) }),
      });
      job.signal.throwIfAborted();
      const url = URL.createObjectURL(result.blob);
      const name = `${source.file.name.replace(/\.[^.]+$/, "")}-trecho-${String(clip.id).padStart(2, "0")}.${result.extension}`;
      downloadUrls.current.set(clip.id, url);
      setDownloads((previous) => ({ ...previous, [clip.id]: { url, name } }));
    } catch (error) {
      if (!job.signal.aborted) {
        const message = error instanceof VideoEditError ? error.message : "Não foi possível gerar este trecho. Tente novamente ou use uma versão atualizada do Chrome ou Edge.";
        setExportError({ id: clip.id, message });
      }
    } finally {
      exportJob.current = null;
      setExporting(null);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section className="min-w-0 space-y-5 rounded-xl border border-zinc-200 bg-white p-4 sm:p-5" aria-label="Prévia e seleção de trechos">
        <div>
          <label htmlFor="clips-file" className="mb-2 block text-sm font-semibold text-zinc-900">Arquivo de vídeo</label>
          <input
            id="clips-file"
            type="file"
            accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
            disabled={Boolean(exporting)}
            onChange={(event) => selectFile(event.target.files?.[0])}
            aria-describedby="clips-formats"
            className="block w-full min-w-0 rounded-md border border-zinc-300 bg-white text-sm text-zinc-700 file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-teal-50 file:px-3 file:font-semibold file:text-teal-900 disabled:opacity-60"
          />
          <p id="clips-formats" className="mt-2 text-xs text-zinc-600">MP4, MOV ou WebM. O vídeo é processado no seu dispositivo.</p>
        </div>

        {videoError && <p role="alert" className="text-sm text-red-700">{videoError}</p>}
        {source && !videoError ? (
          <video
            key={source.url}
            ref={player}
            aria-label="Prévia do vídeo"
            src={source.url}
            preload="metadata"
            controls
            playsInline
            className="block max-h-[52vh] w-full rounded-lg bg-zinc-950 object-contain"
            onLoadedMetadata={(event) => {
              const video = event.currentTarget;
              if (!video.videoWidth || !Number.isFinite(video.duration) || video.duration <= 0) {
                setVideoError("Escolha um arquivo de vídeo com duração válida.");
                return;
              }
              setDuration(video.duration);
            }}
            onError={() => {
              setDuration(0);
              setVideoError("O navegador não conseguiu abrir este vídeo. Tente um MP4 com vídeo H.264.");
            }}
            onPause={() => { finishPreviewAt.current = null; }}
            onSeeking={(event) => setPosition(event.currentTarget.currentTime)}
            onTimeUpdate={(event) => {
              const video = event.currentTarget;
              const endOfPreview = finishPreviewAt.current;
              if (endOfPreview !== null && video.currentTime >= endOfPreview) {
                seek(endOfPreview);
              } else {
                setPosition(video.currentTime);
              }
            }}
          />
        ) : (
          <div className="grid min-h-44 place-content-center justify-items-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 text-center text-sm text-zinc-600">
            <Icon name="film" className="size-7" />
            Escolha um vídeo para ver a prévia e marcar os cortes.
          </div>
        )}

        {source && duration > 0 && (
          <>
            <VideoClipTimeline key={source.url} source={source.url} duration={duration} position={position} start={start} end={end} clips={clips} seek={seek} />
            <fieldset disabled={Boolean(exporting)} className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:p-4">
              {editingId !== null && <p className="text-sm font-semibold text-zinc-900">Editando trecho {editingId}</p>}
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="secondary" className={`flex-col ${disabledClass}`} onClick={() => mark("start")}>
                  Marcar início
                  <span className="font-mono text-xs font-normal tabular-nums">{start === null ? "—" : formatClipTime(start)}</span>
                </Button>
                <Button type="button" variant="secondary" className={`flex-col ${disabledClass}`} onClick={() => mark("end")}>
                  Marcar fim
                  <span className="font-mono text-xs font-normal tabular-nums">{end === null ? "—" : formatClipTime(end)}</span>
                </Button>
              </div>
              {start !== null && end !== null && !selection && <p role="status" className="text-sm text-red-700">Marque o fim em um ponto depois do início.</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={!selection} className={disabledClass} onClick={saveClip}>
                  {editingId === null ? "Adicionar trecho" : "Salvar trecho"}
                </Button>
                <Button type="button" variant="secondary" disabled={!selection} className={disabledClass} onClick={() => { if (selection) preview(selection); }}>
                  Ver seleção
                </Button>
                {editingId !== null && <Button type="button" variant="ghost" onClick={clearSelection}>Cancelar edição</Button>}
              </div>
              {clips.length > 0 && <a href="#clips-heading" className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-800 underline lg:hidden">Ver trechos ({clips.length})</a>}
            </fieldset>
          </>
        )}
      </section>

      <section className="min-w-0 space-y-4 rounded-xl border border-zinc-200 bg-white p-4 sm:p-5" aria-labelledby="clips-heading">
        <h2 id="clips-heading" className="text-base font-semibold text-zinc-900">Trechos</h2>
        {clips.length === 0 ? (
          <p className="text-sm text-zinc-600">Marque um início e um fim na linha do tempo e clique em Adicionar trecho.</p>
        ) : (
          <ul className="space-y-3">
            {clips.map((clip) => (
              <li key={clip.id} className="space-y-2 rounded-lg border border-zinc-200 p-3">
                <h3 className="text-sm font-semibold text-zinc-900">Trecho {clip.id}</h3>
                <p className="font-mono text-xs tabular-nums text-zinc-600">{formatClipTime(clip.start)} – {formatClipTime(clip.end)}</p>
                {exportError?.id === clip.id && <p role="alert" className="text-sm text-red-700">{exportError.message}</p>}
                <div className="flex flex-wrap gap-1">
                  <Button type="button" variant="ghost" disabled={!duration} className={disabledClass} onClick={() => preview(clip)}>Ver trecho</Button>
                  <Button type="button" variant="ghost" disabled={!duration || Boolean(exporting)} className={disabledClass} onClick={() => {
                    setEditingId(clip.id);
                    setStart(clip.start);
                    setEnd(clip.end);
                    seek(clip.start);
                  }}>Editar</Button>
                  <Button type="button" variant="ghost" disabled={Boolean(exporting)} className={disabledClass} onClick={() => {
                    discardDownload(clip.id);
                    setClips((previous) => previous.filter((item) => item.id !== clip.id));
                    if (editingId === clip.id) clearSelection();
                  }}>Remover</Button>
                </div>
                {exporting?.id === clip.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span role="status" className="text-sm text-zinc-700">Exportando… {exporting.progress}%</span>
                    <Button type="button" variant="secondary" onClick={() => exportJob.current?.abort()}>Cancelar</Button>
                  </div>
                ) : downloads[clip.id] ? (
                  <a href={downloads[clip.id].url} download={downloads[clip.id].name} className={downloadClass}>
                    <Icon name="download" className="size-4" /> Baixar trecho
                  </a>
                ) : (
                  <Button type="button" disabled={!duration || Boolean(exporting)} className={disabledClass} onClick={() => void exportClip(clip)}>Gerar arquivo</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
