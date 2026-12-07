"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FileUploadDropzone } from "@/components/tools/pdf-shared/FileUploadDropzone";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/Button";
import { trackToolUse } from "@/lib/analytics/tool-demand";
import { downloadBlob } from "@/lib/pdf/browser-download";
import { extractVideoAudio, extractVideoFrame, inspectVideoForExtraction } from "@/lib/videos/extract-media";

export function MediaExtractTool({ mode }: { mode: "audio" | "frame" }) {
  const [video, setVideo] = useState<{ file: File; duration: number } | null>(null);
  const [seconds, setSeconds] = useState("0");
  const [result, setResult] = useState<{ blob: Blob; url: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = useRef("");
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);

  function clearResult() {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = "";
    setResult(null);
    setError("");
  }

  async function choose(files: File[]) {
    if (busy) return;
    clearResult();
    if (files.length !== 1) {
      setError("Escolha um vídeo por vez.");
      return;
    }
    setBusy(true);
    const [file] = files;
    try {
      const duration = await inspectVideoForExtraction(file);
      if (mounted.current) {
        setSeconds("0");
        setVideo({ file, duration });
      }
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Não foi possível ler o vídeo.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function extract() {
    if (!video || busy) return;
    clearResult();
    setBusy(true);
    try {
      const time = Number(seconds);
      if (mode === "frame" && (!seconds || !Number.isFinite(time) || time < 0 || time > video.duration)) {
        throw new Error("Informe um instante válido dentro do vídeo.");
      }
      const blob = mode === "audio" ? await extractVideoAudio(video.file) : await extractVideoFrame(video.file, time);
      if (!mounted.current) return;
      url.current = URL.createObjectURL(blob);
      const base = video.file.name.replace(/\.[^./]+$/, "") || "video";
      setResult({ blob, url: url.current, name: mode === "audio" ? `${base}-audio.wav` : `${base}-quadro-${time}s.png` });
      void trackToolUse(mode === "audio" ? "extrair-audio-video" : "extrair-quadros-video");
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Não foi possível extrair a mídia.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {!video ? (
        <FileUploadDropzone inputId="extract-video" title="Arraste um vídeo aqui" description="Escolha um MP4, MOV ou WebM para processar neste navegador."
          limitDescription={mode === "audio" ? "Até 100 MB e 5 minutos de áudio." : "Até 100 MB por vídeo."}
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          buttonLabel="Selecionar vídeo" onFilesSelected={choose} disabled={busy} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="break-all font-medium">{video.file.name}</p>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => { setVideo(null); clearResult(); }}>Trocar vídeo</Button>
          </div>
          {mode === "frame" && (
            <TextField id="frame-time" label="Instante em segundos" type="number" step="any" min={0} max={video.duration} value={seconds} disabled={busy}
              hint={`Duração do vídeo: ${video.duration.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} s`}
              onChange={(event) => { setSeconds(event.target.value); clearResult(); }} />
          )}
          <Button type="button" onClick={extract} disabled={busy}>{mode === "frame" ? "Extrair quadro" : "Extrair áudio"}</Button>
        </>
      )}
      {busy && <p role="status" className="text-sm">Processando vídeo…</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {result && (
        <div className="space-y-3">
          {mode === "audio" ? <audio aria-label="Prévia do áudio extraído" controls src={result.url} />
            : <Image unoptimized src={result.url} width={960} height={540} alt="Quadro extraído do vídeo" className="max-h-96 w-auto rounded object-contain" />}
          <Button type="button" onClick={() => downloadBlob(result.blob, result.name)}>{mode === "audio" ? "Baixar WAV" : "Baixar PNG"}</Button>
        </div>
      )}
    </div>
  );
}
