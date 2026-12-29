"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useAutoEditSettings } from "@/components/videos/useAutoEditSettings";
import { VideoAutoEditSettings } from "@/components/videos/VideoAutoEditSettings";
import { VideoPartsPanel } from "@/components/videos/VideoPartsPanel";
import { VideoSpeechControls, type EditorSpeech } from "@/components/videos/VideoSpeechControls";
import { POST_FONTS } from "@/lib/instagram/fonts";
import { captionAt } from "@/lib/videos/editor-speech";
import { PartsQueue, type VideoPart } from "@/lib/videos/parts-queue";
import { equalBoundaries, partFileName, partLabel, partsZipName, planParts, sliceNarration } from "@/lib/videos/split-parts";
import { defaultVideoText, drawVideoText, paintPartLabel, paintVideoCaption, videoTextPositions, type VideoText } from "@/lib/videos/video-text";
import {
  anchorWatermark,
  editVideo,
  MIN_WATERMARK_SCALE,
  VideoEditError,
  watermarkPositions,
  watermarkRect,
  type FreeWatermark,
  type WatermarkPosition,
} from "@/lib/videos/edit-video";

const fileInputClass = "block w-full min-w-0 rounded-md border border-zinc-300 bg-white text-sm text-zinc-700 file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-teal-50 file:px-3 file:font-semibold file:text-teal-900 disabled:opacity-60";
const controlClass = "w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 min-h-11 disabled:opacity-60";
const disabledClass = "disabled:cursor-not-allowed disabled:opacity-50";
const secondsFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

interface LogoGesture {
  pointerId: number;
  action: "move" | "resize";
  clientX: number;
  clientY: number;
  frameWidth: number;
  frameHeight: number;
  logoWidth: number;
  logoHeight: number;
  placement: FreeWatermark;
}

const arrowSteps = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
} as const;

function useObjectUrl() {
  const [url, setUrl] = useState<string>();
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return [url, setUrl] as const;
}

function copyCanvas(source: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext("2d")?.drawImage(source, 0, 0);
  return canvas;
}

export function VideoEditor() {
  const { status: settingsStatus, settings, logoUrl, save, update, changeLogo, restore, reload } = useAutoEditSettings();
  const { partCount, numbering } = settings;
  const { placement, opacity: logoOpacity, visible: logoVisible } = settings.logo;
  const [file, setFile] = useState<File>();
  const [videoUrl, setVideoUrl] = useObjectUrl();
  const [resultUrl, setResultUrl] = useObjectUrl();
  const [resultName, setResultName] = useState("");
  const [meta, setMeta] = useState<{ width: number; height: number; duration: number }>();
  const [loadedLogo, setLoadedLogo] = useState<{ url: string; ratio?: number }>();
  const [videoText, setVideoText] = useState<VideoText>(defaultVideoText);
  const [speech, setSpeech] = useState<EditorSpeech>();
  const [speechBusy, setSpeechBusy] = useState(false);
  const [narrationUrl, setNarrationUrl] = useObjectUrl();
  const [previewTime, setPreviewTime] = useState(0);
  const [start, setStart] = useState("0");
  const [end, setEnd] = useState("");
  const [progress, setProgress] = useState<number>();
  const [videoError, setVideoError] = useState("");
  const [parts, setParts] = useState<VideoPart[]>([]);
  const [partsJob, setPartsJob] = useState({ id: 0, zipName: "" });
  const [preparing, setPreparing] = useState(false);
  const [exportError, setExportError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const logo = useRef<HTMLImageElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const textCanvas = useRef<HTMLCanvasElement>(null);
  const labelCanvas = useRef<HTMLCanvasElement>(null);
  const captionCanvas = useRef<HTMLCanvasElement>(null);
  const narrationPlayer = useRef<HTMLAudioElement>(null);
  const listenPlayer = useRef<HTMLAudioElement>(null);
  const previewEnd = useRef<number | null>(null);
  const exportJob = useRef<AbortController | null>(null);
  const logoGesture = useRef<LogoGesture | null>(null);
  const lastCorner = useRef<WatermarkPosition>("bottom-right");
  const partsQueue = useRef<PartsQueue | null>(null);
  const planJob = useRef<symbol | null>(null);
  const justImported = useRef(false);

  useEffect(() => () => {
    exportJob.current?.abort();
    planJob.current = null;
    partsQueue.current?.dispose();
  }, []);

  useLayoutEffect(() => {
    if (textCanvas.current) drawVideoText(textCanvas.current, videoText);
  }, [meta, videoText]);

  const startSeconds = Number(start);
  const endSeconds = Number(end);
  const validRange = Boolean(meta && start !== "" && end !== "" && startSeconds >= 0 && startSeconds < endSeconds && endSeconds <= meta.duration);
  const narration = speech?.kind === "narration" ? speech.audio : undefined;
  const narrationTooLong = Boolean(narration && validRange && narration.duration > endSeconds - startSeconds);
  const captions = useMemo(() => {
    if (!speech) return [];
    if (speech.kind === "captions") return speech.captions;
    if (!validRange) return [];
    return speech.captions.map((caption) => ({
      ...caption, start: startSeconds + caption.start, end: Math.min(endSeconds, startSeconds + caption.end),
    })).filter((caption) => caption.start < caption.end);
  }, [speech, validRange, startSeconds, endSeconds]);
  const previewCaption = captionAt(captions, previewTime).trim();
  const exporting = progress !== undefined;
  const processingParts = preparing || parts.some(({ status }) => status === "waiting" || status === "processing");
  const busy = exporting || processingParts;
  const logoRatio = loadedLogo?.url === logoUrl ? loadedLogo?.ratio : undefined;
  const logoError = logoUrl && loadedLogo?.url === logoUrl && !logoRatio ? "Não foi possível abrir o logo. Escolha uma imagem PNG, JPG ou WebP." : "";
  const waitingLogo = Boolean(logoUrl && logoVisible && !logoRatio);
  const canExport = validRange && !busy && !speechBusy && !narrationTooLong && !waitingLogo;
  const previewPart = validRange
    ? Math.min(partCount, Math.max(1, equalBoundaries(startSeconds, endSeconds, partCount).filter((boundary) => boundary <= previewTime).length))
    : 1;
  const textScale = meta ? Math.min(1, 4096 / Math.max(meta.width, meta.height)) : 1;
  const overlay = meta && logoRatio ? watermarkRect(meta.width, meta.height, logoRatio, placement) : null;
  const freePlacement = typeof placement !== "string";
  const displayedPlacement = overlay ? { x: overlay.x, y: overlay.y, scale: Math.max(overlay.width, overlay.height) } : null;

  useLayoutEffect(() => {
    const context = captionCanvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    if (previewCaption) paintVideoCaption(context, previewCaption);
  }, [meta, previewCaption]);

  useLayoutEffect(() => {
    const context = labelCanvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    paintPartLabel(context, partLabel(previewPart), numbering);
  }, [meta, previewPart, numbering]);

  // Processamento automático: uma única vez por importação, quando vídeo, configurações e logo estiverem prontos.
  const processImport = useEffectEvent(() => {
    if (!justImported.current || (settings.autoProcess && waitingLogo && !logoError)) return;
    justImported.current = false;
    if (!settings.autoProcess) return;
    if (waitingLogo) setExportError("O processamento automático não começou porque o logo não abriu. Troque ou remova o logo e gere as partes.");
    else void generateParts();
  });
  useEffect(() => {
    if (!meta || settingsStatus === "loading") return;
    const timer = setTimeout(processImport);
    return () => clearTimeout(timer);
  }, [meta, settingsStatus, logoUrl, loadedLogo]);

  function clearResult() {
    setResultUrl(undefined);
    setExportError("");
    previewEnd.current = null;
  }

  function clearParts() {
    planJob.current = null;
    partsQueue.current?.dispose();
    partsQueue.current = null;
    setParts([]);
  }

  function selectVideo(nextFile?: File) {
    clearResult();
    clearParts();
    logoGesture.current = null;
    justImported.current = Boolean(nextFile);
    setFile(nextFile);
    setVideoUrl(nextFile ? URL.createObjectURL(nextFile) : undefined);
    setMeta(undefined);
    setStart("0");
    setEnd("");
    setVideoError("");
    setVideoText(defaultVideoText);
    setSpeech(undefined);
    setSpeechBusy(false);
    setNarrationUrl(undefined);
    setPreviewTime(0);
  }

  function applySpeech(next?: EditorSpeech) {
    clearResult();
    if (next && next.kind === "captions" && speech?.kind === "captions") {
      setSpeech(next);
      return;
    }
    video.current?.pause();
    narrationPlayer.current?.pause();
    setSpeech(next);
    setNarrationUrl(next?.kind === "narration" ? URL.createObjectURL(next.blob) : undefined);
  }

  function syncNarration(element: HTMLVideoElement) {
    const player = narrationPlayer.current;
    if (!player || !narration) return;
    const elapsed = element.currentTime - startSeconds;
    if (!validRange || element.paused || element.seeking || element.readyState < 3
      || elapsed < 0 || elapsed >= narration.duration || element.currentTime >= endSeconds) {
      player.pause();
      return;
    }
    if (player.paused || Math.abs(player.currentTime - elapsed) > 0.25) player.currentTime = elapsed;
    player.playbackRate = element.playbackRate;
    player.volume = element.volume;
    if (player.paused) void player.play().catch(() => undefined);
  }

  function updateVideoText(change: Partial<VideoText>) {
    clearResult();
    setVideoText((previous) => ({ ...previous, ...change }));
  }

  function selectLogo(nextFile?: File) {
    clearResult();
    logoGesture.current = null;
    changeLogo(nextFile);
    if (!nextFile && logoInput.current) logoInput.current.value = "";
  }

  function updateLogo(change: Partial<typeof settings.logo>) {
    clearResult();
    update({ logo: { ...settings.logo, ...change } });
  }

  function changePlacement(next: WatermarkPosition | FreeWatermark) {
    if (typeof next === "string") updateLogo({ placement: next });
    else if (meta && logoRatio) updateLogo({ placement: anchorWatermark(watermarkRect(meta.width, meta.height, logoRatio, next)) });
  }

  function choosePosition(value: WatermarkPosition | "free") {
    if (value === "free") {
      if (displayedPlacement) changePlacement(displayedPlacement);
    } else {
      lastCorner.current = value;
      changePlacement(value);
    }
  }

  function startLogoGesture(event: PointerEvent<HTMLButtonElement>, action: LogoGesture["action"]) {
    if (event.button !== 0 || logoGesture.current || !displayedPlacement || !overlay || !video.current) return;
    const frame = video.current.getBoundingClientRect();
    if (!frame.width || !frame.height) return;

    video.current.pause();
    event.currentTarget.setPointerCapture(event.pointerId);
    logoGesture.current = {
      pointerId: event.pointerId,
      action,
      clientX: event.clientX,
      clientY: event.clientY,
      frameWidth: frame.width,
      frameHeight: frame.height,
      logoWidth: overlay.width * frame.width,
      logoHeight: overlay.height * frame.height,
      placement: displayedPlacement,
    };
  }

  function moveLogoPointer(event: PointerEvent<HTMLButtonElement>) {
    const gesture = logoGesture.current;
    if (gesture?.pointerId !== event.pointerId || exportJob.current) return;
    const dx = event.clientX - gesture.clientX;
    const dy = event.clientY - gesture.clientY;

    if (gesture.action === "move") {
      changePlacement({
        ...gesture.placement,
        x: gesture.placement.x + dx / gesture.frameWidth,
        y: gesture.placement.y + dy / gesture.frameHeight,
      });
    } else {
      const { logoWidth, logoHeight } = gesture;
      const growth = (dx * logoWidth + dy * logoHeight) / (logoWidth ** 2 + logoHeight ** 2);
      changePlacement({ ...gesture.placement, scale: gesture.placement.scale * (1 + growth) });
    }
  }

  function endLogoGesture(event: PointerEvent<HTMLButtonElement>) {
    if (logoGesture.current?.pointerId === event.pointerId) logoGesture.current = null;
  }

  function moveLogoWithKeys(event: KeyboardEvent<HTMLButtonElement>, action: LogoGesture["action"]) {
    const direction = arrowSteps[event.key as keyof typeof arrowSteps];
    if (!direction || !displayedPlacement) return;
    event.preventDefault();
    const [dx, dy] = direction;
    const step = event.shiftKey ? 0.05 : 0.01;
    changePlacement(action === "move"
      ? { ...displayedPlacement, x: displayedPlacement.x + dx * step, y: displayedPlacement.y + dy * step }
      : { ...displayedPlacement, scale: displayedPlacement.scale + (dx - dy) * step });
  }

  function loadVideo(element: HTMLVideoElement) {
    const { videoWidth: width, videoHeight: height, duration } = element;
    if (!width || !height || !Number.isFinite(duration) || duration <= 0) {
      setVideoError("Escolha um arquivo de vídeo com duração válida.");
      return;
    }
    setMeta({ width, height, duration });
    setEnd(String(duration));
  }

  function playRange() {
    if (!video.current || !validRange) return;
    video.current.currentTime = startSeconds;
    previewEnd.current = endSeconds;
    void video.current.play().catch(() => { previewEnd.current = null; });
  }

  async function exportVideo() {
    if (!file || !canExport || exportJob.current) return;
    const job = new AbortController();
    exportJob.current = job;
    video.current?.pause();
    listenPlayer.current?.pause();
    clearResult();
    setProgress(0);

    try {
      const result = await editVideo({
        file, start: startSeconds, end: endSeconds, logo: logo.current, placement, logoOpacity, textOverlay: textCanvas.current, signal: job.signal,
        captions, narration,
        onProgress: (fraction) => setProgress(Math.round(fraction * 100)),
      });
      job.signal.throwIfAborted();
      setResultName(`${file.name.replace(/\.[^.]+$/, "")}-editado.${result.extension}`);
      setResultUrl(URL.createObjectURL(result.blob));
    } catch (error) {
      if (!job.signal.aborted) {
        setExportError(error instanceof VideoEditError
          ? error.message
          : "Não foi possível exportar este vídeo. Tente com outro arquivo ou no Chrome ou Edge atualizado.");
      }
    } finally {
      exportJob.current = null;
      setProgress(undefined);
    }
  }

  async function generateParts() {
    if (!file || !meta || !canExport) return;
    const job = Symbol();
    clearResult();
    clearParts();
    planJob.current = job;
    video.current?.pause();
    listenPlayer.current?.pause();
    setPreparing(true);

    // Cópia do que está na tela: "Tentar novamente" refaz a parte igual às outras, mesmo que a edição mude depois.
    const width = Math.max(1, Math.round(meta.width * textScale));
    const height = Math.max(1, Math.round(meta.height * textScale));
    const logoImage = logo.current;
    const text = textCanvas.current && copyCanvas(textCanvas.current);

    try {
      const ranges = await planParts(file, startSeconds, endSeconds, partCount);
      if (planJob.current !== job) return;
      const queue = new PartsQueue(ranges, async (range, signal, onProgress) => {
        let textOverlay = text;
        if (numbering.enabled) {
          textOverlay = document.createElement("canvas");
          textOverlay.width = width;
          textOverlay.height = height;
          const context = textOverlay.getContext("2d");
          if (!context) throw new VideoEditError("Não foi possível aplicar a numeração neste dispositivo.");
          if (text) context.drawImage(text, 0, 0);
          paintPartLabel(context, partLabel(range.number), numbering);
        }
        const { blob, extension } = await editVideo({
          file, start: range.start, end: range.end, logo: logoImage, placement, logoOpacity, textOverlay, captions,
          narration: narration && sliceNarration(narration, range.start - startSeconds, range.end - startSeconds),
          signal, onProgress,
        });
        return { blob, name: partFileName(file.name, range.number, extension) };
      }, setParts);
      partsQueue.current = queue;
      setPartsJob((previous) => ({ id: previous.id + 1, zipName: partsZipName(file.name) }));
      void queue.run();
    } catch (error) {
      if (planJob.current === job) {
        setExportError(error instanceof VideoEditError ? error.message : "Não foi possível dividir este vídeo. Tente com outro arquivo ou no Chrome ou Edge atualizado.");
      }
    } finally {
      setPreparing(false);
    }
  }

  return (
    <div>
      <div className={`grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] ${parts.length ? "lg:grid-rows-[auto_1fr]" : ""}`}>
        <div className="min-w-0 space-y-4 rounded-xl border border-zinc-200 bg-white p-4 sm:p-5 lg:sticky lg:top-20 lg:self-start">
          <div>
            <label htmlFor="editor-video" className="mb-2 block text-sm font-semibold text-zinc-900">Arquivo de vídeo</label>
            <input
              id="editor-video"
              type="file"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              disabled={busy}
              onChange={(event) => selectVideo(event.target.files?.[0])}
              className={fileInputClass}
              aria-describedby="editor-video-formats"
            />
            <p id="editor-video-formats" className="mt-2 text-xs text-zinc-600">MP4, MOV ou WebM. O corte e a exportação são feitos no seu dispositivo.</p>
          </div>

          {videoError && <p role="alert" className="text-sm text-red-700">{videoError}</p>}
          {videoUrl && !videoError ? (
            <div className="overflow-hidden rounded-lg bg-black">
              <div className="relative mx-auto max-w-full" style={{ width: meta ? Math.min(720, 420 * meta.width / meta.height) : undefined }}>
                <video
                  key={videoUrl}
                  ref={video}
                  src={videoUrl}
                  controls
                  muted={Boolean(narration)}
                  playsInline
                  preload="metadata"
                  aria-label="Prévia do vídeo"
                  className="block w-full"
                  onLoadedMetadata={(event) => loadVideo(event.currentTarget)}
                  onError={() => {
                    setMeta(undefined);
                    clearResult();
                    setVideoError("O navegador não conseguiu abrir este vídeo. Tente um MP4 com vídeo H.264.");
                  }}
                  onPlay={() => listenPlayer.current?.pause()}
                  onPlaying={(event) => syncNarration(event.currentTarget)}
                  onWaiting={() => narrationPlayer.current?.pause()}
                  onPause={() => { previewEnd.current = null; narrationPlayer.current?.pause(); }}
                  onSeeking={(event) => {
                    setPreviewTime(event.currentTarget.currentTime);
                    narrationPlayer.current?.pause();
                  }}
                  onSeeked={(event) => syncNarration(event.currentTarget)}
                  onRateChange={(event) => syncNarration(event.currentTarget)}
                  onVolumeChange={(event) => {
                    if (narration && !event.currentTarget.muted) event.currentTarget.muted = true;
                    syncNarration(event.currentTarget);
                  }}
                  onTimeUpdate={(event) => {
                    const element = event.currentTarget;
                    if (previewEnd.current !== null && element.currentTime >= previewEnd.current) {
                      element.currentTime = previewEnd.current;
                      previewEnd.current = null;
                      element.pause();
                    }
                    setPreviewTime(element.currentTime);
                    syncNarration(element);
                  }}
                />
                {logoUrl && logoVisible && !logoError && (
                  <div
                    className="pointer-events-none absolute inset-auto"
                    style={overlay ? {
                      left: `${overlay.x * 100}%`,
                      top: `${overlay.y * 100}%`,
                      width: `${overlay.width * 100}%`,
                      height: `${overlay.height * 100}%`,
                    } : { visibility: "hidden" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Prévia do arquivo local e fonte de pixels para a exportação. */}
                    <img
                      key={logoUrl}
                      ref={logo}
                      src={logoUrl}
                      alt=""
                      draggable={false}
                      className="block size-full"
                      style={{ opacity: logoOpacity }}
                      onLoad={(event) => setLoadedLogo({ url: logoUrl, ratio: event.currentTarget.naturalWidth / event.currentTarget.naturalHeight })}
                      onError={() => setLoadedLogo({ url: logoUrl })}
                    />
                    {freePlacement && overlay && !busy && (
                      <>
                        <button
                          type="button"
                          aria-label="Mover logo na prévia"
                          aria-describedby="editor-logo-gesture"
                          className="pointer-events-auto absolute inset-0 touch-none cursor-move border border-white shadow-[0_0_0_1px_#00545f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
                          onPointerDown={(event) => startLogoGesture(event, "move")}
                          onPointerMove={moveLogoPointer}
                          onPointerUp={endLogoGesture}
                          onLostPointerCapture={endLogoGesture}
                          onKeyDown={(event) => moveLogoWithKeys(event, "move")}
                        />
                        <button
                          type="button"
                          aria-label="Redimensionar logo na prévia"
                          aria-describedby="editor-logo-gesture"
                          className="pointer-events-auto absolute right-0 bottom-0 grid size-8 translate-x-1/3 translate-y-1/3 touch-none cursor-nwse-resize place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-teal-300"
                          onPointerDown={(event) => startLogoGesture(event, "resize")}
                          onPointerMove={moveLogoPointer}
                          onPointerUp={endLogoGesture}
                          onLostPointerCapture={endLogoGesture}
                          onKeyDown={(event) => moveLogoWithKeys(event, "resize")}
                        >
                          <span className="size-3.5 rounded-full border-2 border-teal-800 bg-white" />
                        </button>
                      </>
                    )}
                  </div>
                )}
                {meta && videoText.value.trim() && (
                  <canvas
                    ref={textCanvas}
                    width={Math.max(1, Math.round(meta.width * textScale))}
                    height={Math.max(1, Math.round(meta.height * textScale))}
                    role="img"
                    aria-label={`Texto na prévia: ${videoText.value}`}
                    className="pointer-events-none absolute inset-0 size-full"
                  />
                )}
                {meta && numbering.enabled && (
                  <canvas
                    ref={labelCanvas}
                    width={Math.max(1, Math.round(meta.width * textScale))}
                    height={Math.max(1, Math.round(meta.height * textScale))}
                    role="img"
                    aria-label={`Numeração na prévia: ${partLabel(previewPart)}`}
                    className="pointer-events-none absolute inset-0 size-full"
                  />
                )}
                {meta && previewCaption && (
                  <canvas
                    ref={captionCanvas}
                    width={Math.max(1, Math.round(meta.width * textScale))}
                    height={Math.max(1, Math.round(meta.height * textScale))}
                    role="img"
                    aria-label={previewCaption}
                    className="pointer-events-none absolute inset-0 size-full"
                  />
                )}
                {narrationUrl && <audio key={narrationUrl} ref={narrationPlayer} src={narrationUrl} preload="auto" hidden />}
              </div>
            </div>
          ) : (
            <div className="grid min-h-40 place-content-center justify-items-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 text-center text-sm text-zinc-500">
              <Icon name="film" className="size-7" />
              A prévia aparece aqui ao selecionar um vídeo.
            </div>
          )}
          {preparing && <p role="status" className="text-sm text-zinc-700">Preparando a divisão…</p>}
          {exportError && <p role="alert" className="text-sm text-red-700">{exportError}</p>}
        </div>
        {parts.length > 0 && (
          <VideoPartsPanel key={partsJob.id} parts={parts} zipName={partsJob.zipName}
            onRetry={(numbers) => void partsQueue.current?.retry(numbers)} onCancel={() => partsQueue.current?.cancel()} />
        )}

        <fieldset disabled={busy} className={`min-w-0 self-start divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white px-4 sm:px-5 ${parts.length ? "lg:col-start-2 lg:row-span-2 lg:row-start-1" : ""}`}>
          <VideoAutoEditSettings status={settingsStatus} settings={settings} save={save}
            duration={validRange ? endSeconds - startSeconds : undefined}
            onChange={update} onReload={reload}
            onRestore={() => { clearResult(); if (logoInput.current) logoInput.current.value = ""; restore(); }} />

          <section className="space-y-3 py-4" aria-labelledby="editor-trim-heading">
            <h2 id="editor-trim-heading" className="text-base font-semibold text-zinc-900">Cortar vídeo</h2>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-sm text-zinc-700">
                <span>Início (s)</span>
                <input type="number" min="0" max={meta?.duration} step="any" required value={start} disabled={!meta} className={controlClass}
                  onChange={(event) => { video.current?.pause(); clearResult(); setStart(event.target.value); }} />
              </label>
              <label className="space-y-1 text-sm text-zinc-700">
                <span>Fim (s)</span>
                <input type="number" min="0" max={meta?.duration} step="any" required value={end} disabled={!meta} className={controlClass}
                  onChange={(event) => { video.current?.pause(); clearResult(); setEnd(event.target.value); }} />
              </label>
            </div>
            {meta && (validRange ? (
              <p className="text-sm text-zinc-600">Duração do trecho {secondsFormat.format(endSeconds - startSeconds)} s</p>
            ) : (
              <p role="status" className="text-sm text-red-700">Escolha um início antes do fim, entre 0 e {secondsFormat.format(meta.duration)} s.</p>
            ))}
            <Button type="button" variant="secondary" disabled={!validRange} onClick={playRange} className={disabledClass}>Reproduzir trecho</Button>
          </section>

          <VideoSpeechControls key={videoUrl ?? "no-video"} file={meta ? file : undefined}
            range={validRange ? { start: startSeconds, end: endSeconds } : undefined}
            speech={speech} narrationUrl={narrationUrl} busy={speechBusy} onBusyChange={setSpeechBusy}
            onSpeechChange={applySpeech} onListen={() => video.current?.pause()} listenRef={listenPlayer} />

          <section className="space-y-3 py-4" aria-labelledby="editor-watermark-heading">
            <h2 id="editor-watermark-heading" className="text-base font-semibold text-zinc-900">Marca d’água</h2>
            <div>
              <label htmlFor="editor-logo" className="mb-1 block text-sm text-zinc-700">Logo (opcional)</label>
              <input id="editor-logo" ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" disabled={settingsStatus === "loading"}
                className={fileInputClass} onChange={(event) => selectLogo(event.target.files?.[0])} aria-describedby="editor-logo-formats" />
              <p id="editor-logo-formats" className="mt-2 text-xs text-zinc-600">PNG, JPG ou WebP. Use PNG para um fundo transparente. O logo e os ajustes abaixo valem também para os próximos vídeos.</p>
              {logoError && <p role="alert" className="mt-2 text-sm text-red-700">{logoError}</p>}
            </div>
            {logoUrl && (
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Miniatura do arquivo local do logo. */}
                  <img src={logoUrl} alt="Logo atual" className="size-14 rounded-md border border-zinc-200 bg-zinc-200 object-contain" />
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-zinc-900">
                    <input type="checkbox" className="size-4 accent-teal-700" checked={logoVisible} onChange={(event) => updateLogo({ visible: event.target.checked })} />
                    Mostrar logo nos vídeos
                  </label>
                </div>
                <label className="block text-sm text-zinc-700">
                  <span>Opacidade do logo</span>
                  <input type="range" min={10} max={100} value={Math.round(logoOpacity * 100)} aria-valuetext={`${Math.round(logoOpacity * 100)}%`}
                    onChange={(event) => updateLogo({ opacity: event.target.valueAsNumber / 100 })}
                    className="block h-9 w-full cursor-pointer accent-teal-700" />
                </label>
                <label className="block space-y-1 text-sm text-zinc-700">
                  <span>Posição do logo</span>
                  <select
                    className={controlClass}
                    disabled={!overlay}
                    value={freePlacement ? "free" : placement}
                    onChange={(event) => choosePosition(event.target.value as WatermarkPosition | "free")}
                  >
                    {Object.entries(watermarkPositions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    <option value="free">Posição livre</option>
                  </select>
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={freePlacement ? "primary" : "secondary"}
                    aria-pressed={freePlacement}
                    disabled={!overlay}
                    className={disabledClass}
                    onClick={() => choosePosition(freePlacement ? lastCorner.current : "free")}
                  >
                    Posição livre
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => selectLogo()}>Remover logo</Button>
                </div>
              </div>
            )}
            {freePlacement && displayedPlacement && (
              <div className="space-y-2">
                <label className="block text-sm text-zinc-700">
                  <span>Tamanho do logo</span>
                  <input
                    type="range"
                    min={MIN_WATERMARK_SCALE * 100}
                    max={100}
                    value={Math.round(displayedPlacement.scale * 100)}
                    onChange={(event) => changePlacement({ ...displayedPlacement, scale: event.target.valueAsNumber / 100 })}
                    className="block h-9 w-full cursor-pointer accent-teal-700"
                  />
                </label>
                <p id="editor-logo-gesture" className="text-xs text-zinc-600">
                  Arraste o logo na prévia para mover. Use a alça no canto para redimensionar. Pelo teclado, use as setas.
                </p>
              </div>
            )}
          </section>

          <section className="space-y-3 py-4" aria-labelledby="editor-text-heading">
            <h2 id="editor-text-heading" className="text-base font-semibold text-zinc-900">Texto no vídeo</h2>
            <div>
              <label htmlFor="editor-video-text" className="mb-1 block text-sm text-zinc-700">Texto (opcional)</label>
              <textarea
                id="editor-video-text"
                rows={2}
                maxLength={300}
                value={videoText.value}
                disabled={!meta}
                onChange={(event) => updateVideoText({ value: event.target.value })}
                className={controlClass}
              />
            </div>
            <div>
              <label htmlFor="editor-text-font" className="mb-1 block text-sm text-zinc-700">Fonte</label>
              <select id="editor-text-font" className={controlClass} disabled={!meta} value={videoText.fontId} onChange={(event) => updateVideoText({ fontId: event.target.value })}>
                {POST_FONTS.map((font) => <option key={font.id} value={font.id}>{font.label}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 items-start gap-3">
              <div>
                <label htmlFor="editor-text-size" className="mb-1 block text-sm text-zinc-700">Tamanho da fonte</label>
                <input
                  id="editor-text-size"
                  type="range"
                  min={3}
                  max={20}
                  value={videoText.size}
                  aria-valuetext={`${videoText.size}% do lado menor do vídeo`}
                  disabled={!meta}
                  onChange={(event) => updateVideoText({ size: event.target.valueAsNumber })}
                  className="block h-11 w-full cursor-pointer accent-teal-700 disabled:opacity-60"
                />
              </div>
              <div>
                <label htmlFor="editor-text-position" className="mb-1 block text-sm text-zinc-700">Posição do texto</label>
                <select
                  id="editor-text-position"
                  className={controlClass}
                  disabled={!meta}
                  value={videoText.position}
                  onChange={(event) => updateVideoText({ position: event.target.value as VideoText["position"] })}
                >
                  {Object.entries(videoTextPositions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
            </div>
            <p className="text-xs text-zinc-600">O texto aparece durante todo o trecho exportado.</p>
          </section>
        </fieldset>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="button" disabled={!canExport} onClick={() => void generateParts()} className={disabledClass}>
          {partCount === 1 ? "Gerar 1 parte" : `Gerar ${partCount} partes`}
        </Button>
        <Button type="button" variant="secondary" disabled={!canExport} onClick={exportVideo} className={disabledClass}>
          Exportar sem dividir
        </Button>
        {exporting && (
          <>
            <span role="status" className="text-sm text-zinc-700">Exportando… {progress}%</span>
            <Button type="button" variant="secondary" onClick={() => exportJob.current?.abort()}>Cancelar</Button>
          </>
        )}
        {resultUrl && (
          <a href={resultUrl} download={resultName} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-100">
            <Icon name="download" className="size-4" /> Baixar vídeo editado
          </a>
        )}
      </div>
      {numbering.enabled && <p className="mt-2 text-xs text-zinc-600">A numeração entra só nas partes, não no vídeo exportado sem dividir.</p>}
      {narrationTooLong && <p role="status" className="mt-3 text-sm text-red-700">A narração é mais longa que o corte. Amplie o trecho ou gere uma narração mais curta para exportar.</p>}
    </div>
  );
}
