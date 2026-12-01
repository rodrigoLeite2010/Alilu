"use client";

import { useEffect, useState } from "react";

export interface ClipRange {
  start: number;
  end: number;
}

const frameCount = 8;
const frameSlots = Array.from({ length: frameCount }, (_, index) => index);

export function formatClipTime(time: number) {
  const milliseconds = Math.round(time * 1000);
  const hours = Math.floor(milliseconds / 3_600_000);
  const minutes = Math.floor(milliseconds / 60_000) % 60;
  const seconds = Math.floor(milliseconds / 1000) % 60;
  const fraction = milliseconds % 1000;
  const clock = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(fraction).padStart(3, "0")}`;
  return hours ? `${hours}:${clock}` : clock;
}

interface VideoClipTimelineProps {
  source: string;
  duration: number;
  position: number;
  start: number | null;
  end: number | null;
  clips: ClipRange[];
  seek: (position: number) => void;
}

export function VideoClipTimeline({ source, duration, position, start, end, clips, seek }: VideoClipTimelineProps) {
  const [frames, setFrames] = useState<string[]>([]);

  useEffect(() => {
    const sampler = document.createElement("video");
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 72;
    const context = canvas.getContext("2d");
    if (!context) return;

    let index = 0;
    function seekFrame() {
      sampler.currentTime = duration * (index + 0.5) / frameCount;
    }

    function captureFrame() {
      if (!context || !sampler.videoWidth || !sampler.videoHeight) return;
      const scale = Math.min(canvas.width / sampler.videoWidth, canvas.height / sampler.videoHeight);
      const width = sampler.videoWidth * scale;
      const height = sampler.videoHeight * scale;
      context.fillStyle = "#18181b";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(sampler, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      const thumbnail = canvas.toDataURL("image/jpeg", 0.72);
      setFrames((previous) => [...previous, thumbnail]);
      index += 1;
      if (index < frameCount) seekFrame();
    }

    sampler.muted = true;
    sampler.playsInline = true;
    sampler.preload = "auto";
    sampler.addEventListener("loadedmetadata", seekFrame, { once: true });
    sampler.addEventListener("seeked", captureFrame);
    sampler.src = source;

    return () => {
      sampler.removeEventListener("loadedmetadata", seekFrame);
      sampler.removeEventListener("seeked", captureFrame);
      sampler.removeAttribute("src");
      sampler.load();
    };
  }, [duration, source]);

  const percent = (time: number) => `${time / duration * 100}%`;

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="clips-timeline" className="text-sm font-semibold text-zinc-900">Linha do tempo</label>
        <span className="font-mono text-xs tabular-nums text-zinc-600 sm:text-sm">{formatClipTime(position)} / {formatClipTime(duration)}</span>
      </div>
      <div className="relative mt-2 h-14 overflow-hidden rounded-lg bg-zinc-900 sm:h-16">
        <div aria-hidden="true" className="absolute inset-0 grid grid-cols-8 divide-x divide-white/15">
          {frameSlots.map((slot) => (
            <div key={slot} className="min-w-0 bg-zinc-800">
              {frames[slot] && (
                // eslint-disable-next-line @next/next/no-img-element -- Miniatura gerada localmente a partir do vídeo selecionado.
                <img src={frames[slot]} alt="" className="size-full object-cover opacity-75" />
              )}
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {clips.map((clip, index) => (
            <span key={index} className="absolute bottom-0 h-1 min-w-0.5 rounded-t bg-teal-300" style={{ left: percent(clip.start), width: percent(clip.end - clip.start) }} />
          ))}
          {start !== null && end !== null && end > start && (
            <span className="absolute inset-y-0 bg-teal-500/40" style={{ left: percent(start), width: percent(end - start) }} />
          )}
          {start !== null && <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-teal-300" style={{ left: percent(start) }} />}
          {end !== null && <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-amber-300" style={{ left: percent(end) }} />}
        </div>
        <input
          id="clips-timeline"
          type="range"
          min={0}
          max={duration}
          step="any"
          value={position}
          aria-valuetext={formatClipTime(position)}
          aria-describedby="clips-timeline-help"
          onChange={(event) => seek(event.target.valueAsNumber)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const step = event.shiftKey ? 1 : 0.1;
            seek(position + (event.key === "ArrowRight" ? step : -step));
          }}
          className="absolute inset-0 block size-full cursor-ew-resize appearance-none bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-300 [&::-webkit-slider-runnable-track]:h-full [&::-webkit-slider-thumb]:h-full [&::-webkit-slider-thumb]:w-1 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_#18181b] [&::-moz-range-thumb]:h-full [&::-moz-range-thumb]:w-1 [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow-[0_0_0_1px_#18181b]"
        />
      </div>
      <p id="clips-timeline-help" className="mt-2 text-xs text-zinc-600">Arraste para localizar a cena. Use ← e → para ajustar em décimos de segundo.</p>
    </div>
  );
}
