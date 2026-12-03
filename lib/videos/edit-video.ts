import type { AudioCodec, OutputFormat, VideoCodec, VideoSample } from "mediabunny";

export const watermarkPositions = {
  "bottom-right": "Inferior direito",
  "bottom-left": "Inferior esquerdo",
  "top-right": "Superior direito",
  "top-left": "Superior esquerdo",
} as const;

export type WatermarkPosition = keyof typeof watermarkPositions;

export interface FreeWatermark {
  x: number;
  y: number;
  scale: number;
}

export type WatermarkPlacement = WatermarkPosition | FreeWatermark;
export const MIN_WATERMARK_SCALE = 0.05;

export class VideoEditError extends Error {}

export function watermarkRect(width: number, height: number, logoRatio: number, placement: WatermarkPlacement) {
  const heightPerWidth = width / (height * logoRatio);
  if (typeof placement !== "string") {
    const logoWidth = Math.min(1, 1 / heightPerWidth) * Math.min(1, Math.max(MIN_WATERMARK_SCALE, placement.scale));
    const logoHeight = Math.min(1, logoWidth * heightPerWidth);
    return {
      x: Math.max(0, Math.min(1 - logoWidth, placement.x)),
      y: Math.max(0, Math.min(1 - logoHeight, placement.y)),
      width: logoWidth,
      height: logoHeight,
    };
  }

  const margin = Math.min(width, height) * 0.04;
  const logoWidth = Math.min(0.18, 0.24 / heightPerWidth);
  const logoHeight = logoWidth * heightPerWidth;
  return {
    x: placement.endsWith("right") ? 1 - logoWidth - margin / width : margin / width,
    y: placement.startsWith("bottom") ? 1 - logoHeight - margin / height : margin / height,
    width: logoWidth,
    height: logoHeight,
  };
}

interface EditVideoOptions {
  file: File;
  start: number;
  end: number;
  logo?: HTMLImageElement | null;
  placement?: WatermarkPlacement;
  textOverlay?: HTMLCanvasElement | null;
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

export async function editVideo({ file, start, end, logo, placement = "bottom-right", textOverlay, signal, onProgress }: EditVideoOptions) {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") {
    throw new VideoEditError("Este navegador não oferece suporte à exportação. Tente no Chrome ou Edge atualizado.");
  }

  const { BlobSource, BufferTarget, Conversion, Input, MP4, Mp4OutputFormat, Output, QTFF, WEBM, WebMOutputFormat } = await import("mediabunny");
  const input = new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });
  const formats = [
    { format: new Mp4OutputFormat(), videoCodec: "avc", audioCodec: "aac", mimeType: "video/mp4", extension: "mp4" },
    { format: new WebMOutputFormat(), videoCodec: "vp9", audioCodec: "opus", mimeType: "video/webm", extension: "webm" },
  ] satisfies { format: OutputFormat; videoCodec: VideoCodec; audioCodec: AudioCodec; mimeType: string; extension: string }[];

  let context: CanvasRenderingContext2D | null = null;
  const process = logo || textOverlay ? (sample: VideoSample) => {
    const { displayWidth: width, displayHeight: height } = sample;
    if (!context) {
      const canvas = document.createElement("canvas");
      context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new VideoEditError("Não foi possível aplicar o texto ou a marca d’água neste dispositivo.");
    }
    if (context.canvas.width !== width || context.canvas.height !== height) {
      context.canvas.width = width;
      context.canvas.height = height;
    }
    sample.draw(context, 0, 0);
    if (logo) {
      const rect = watermarkRect(width, height, logo.naturalWidth / logo.naturalHeight, placement);
      context.drawImage(logo, rect.x * width, rect.y * height, rect.width * width, rect.height * height);
    }
    if (textOverlay) context.drawImage(textOverlay, 0, 0, width, height);
    return context.canvas;
  } : undefined;

  try {
    if (!(await input.getPrimaryVideoTrack())) throw new VideoEditError("O arquivo escolhido não contém um vídeo.");

    for (const { format, videoCodec, audioCodec, mimeType, extension } of formats) {
      signal.throwIfAborted();
      const target = new BufferTarget();
      const conversion = await Conversion.init({
        input,
        output: new Output({ format, target }),
        tracks: "primary",
        trim: { start, end },
        copy: false,
        video: { codec: videoCodec, process },
        audio: { codec: audioCodec },
        tags: {},
        showWarnings: false,
      });

      if (!conversion.isValid || conversion.discardedTracks.length > 0 || signal.aborted) {
        await conversion.cancel();
        signal.throwIfAborted();
        continue;
      }

      conversion.onProgress = onProgress;
      const cancel = () => { void conversion.cancel().catch(() => undefined); };
      signal.addEventListener("abort", cancel, { once: true });
      try {
        await conversion.execute();
        signal.throwIfAborted();
        if (target.buffer?.byteLength) {
          return { blob: new Blob([target.buffer], { type: mimeType }), extension };
        }
      } finally {
        signal.removeEventListener("abort", cancel);
      }
    }

    throw new VideoEditError("Não foi possível exportar esse vídeo com os formatos de áudio e vídeo disponíveis neste navegador. Tente com um MP4 ou no Chrome ou Edge atualizado.");
  } finally {
    input.dispose();
  }
}
