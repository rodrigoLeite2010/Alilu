import type { AudioCodec, OutputFormat, VideoCodec, VideoSample } from "mediabunny";
import { captionAt, type VideoCaption } from "./editor-speech";
import { paintVideoCaption } from "./video-text";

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

/**
 * Posição livre independente do formato do quadro: 0 encosta na margem
 * esquerda/superior e 1 na direita/inferior. É a forma salva por usuário:
 * um logo no canto continua no canto em vídeos com outra proporção.
 */
export interface AnchoredWatermark {
  alignX: number;
  alignY: number;
  scale: number;
}

export type WatermarkPlacement = WatermarkPosition | FreeWatermark | AnchoredWatermark;
export const MIN_WATERMARK_SCALE = 0.05;

export class VideoEditError extends Error {}

export function watermarkRect(width: number, height: number, logoRatio: number, placement: WatermarkPlacement) {
  const heightPerWidth = width / (height * logoRatio);
  if (typeof placement !== "string") {
    const logoWidth = Math.min(1, 1 / heightPerWidth) * Math.min(1, Math.max(MIN_WATERMARK_SCALE, placement.scale));
    const logoHeight = Math.min(1, logoWidth * heightPerWidth);
    const x = "alignX" in placement ? placement.alignX * (1 - logoWidth) : placement.x;
    const y = "alignY" in placement ? placement.alignY * (1 - logoHeight) : placement.y;
    return {
      x: Math.max(0, Math.min(1 - logoWidth, x)),
      y: Math.max(0, Math.min(1 - logoHeight, y)),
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

export function anchorWatermark(rect: ReturnType<typeof watermarkRect>): AnchoredWatermark {
  const align = (position: number, size: number) => size < 1 ? Math.min(1, position / (1 - size)) : 0;
  return { alignX: align(rect.x, rect.width), alignY: align(rect.y, rect.height), scale: Math.max(rect.width, rect.height) };
}

interface EditVideoOptions {
  file: File;
  start: number;
  end: number;
  logo?: HTMLImageElement | null;
  placement?: WatermarkPlacement;
  logoOpacity?: number;
  textOverlay?: HTMLCanvasElement | null;
  captions?: readonly VideoCaption[];
  narration?: AudioBuffer;
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

export async function editVideo({ file, start, end, logo, placement = "bottom-right", logoOpacity = 1, textOverlay, captions = [], narration, signal, onProgress }: EditVideoOptions) {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") {
    throw new VideoEditError("Este navegador não oferece suporte à exportação. Tente no Chrome ou Edge atualizado.");
  }

  const { AudioBufferSource, BlobSource, BufferTarget, canEncodeAudio, Conversion, Input, MP4, Mp4OutputFormat, Output, QTFF, QUALITY_MEDIUM, WEBM, WebMOutputFormat } = await import("mediabunny");
  const input = new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });
  const formats = [
    { format: new Mp4OutputFormat(), videoCodec: "avc", audioCodec: "aac", mimeType: "video/mp4", extension: "mp4" },
    { format: new WebMOutputFormat(), videoCodec: "vp9", audioCodec: "opus", mimeType: "video/webm", extension: "webm" },
  ] satisfies { format: OutputFormat; videoCodec: VideoCodec; audioCodec: AudioCodec; mimeType: string; extension: string }[];

  let context: CanvasRenderingContext2D | null = null;
  const process = logo || textOverlay || captions.length ? (sample: VideoSample) => {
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
      context.globalAlpha = logoOpacity;
      context.drawImage(logo, rect.x * width, rect.y * height, rect.width * width, rect.height * height);
      context.globalAlpha = 1;
    }
    if (textOverlay) context.drawImage(textOverlay, 0, 0, width, height);
    const caption = captionAt(captions, start + sample.timestamp);
    if (caption) paintVideoCaption(context, caption);
    return context.canvas;
  } : undefined;

  try {
    if (!(await input.getPrimaryVideoTrack())) throw new VideoEditError("O arquivo escolhido não contém um vídeo.");

    for (const { format, videoCodec, audioCodec, mimeType, extension } of formats) {
      signal.throwIfAborted();
      if (narration && !(await canEncodeAudio(audioCodec, {
        numberOfChannels: narration.numberOfChannels, sampleRate: narration.sampleRate, quality: QUALITY_MEDIUM,
      }))) continue;
      const target = new BufferTarget();
      const output = new Output({ format, target });
      const conversion = await Conversion.init({
        input,
        output,
        ...(narration ? { composable: true } : { tags: {} }),
        tracks: "primary",
        trim: { start, end },
        copy: false,
        video: { codec: videoCodec, process },
        audio: narration ? { discard: true } : { codec: audioCodec },
        showWarnings: false,
      });

      if (!conversion.isValid || !conversion.utilizedTracks.some((track) => track.isVideoTrack())
        || conversion.discardedTracks.some((track) => track.reason !== "discarded_by_user") || signal.aborted) {
        await conversion.cancel();
        signal.throwIfAborted();
        continue;
      }

      conversion.onProgress = onProgress;
      const cancel = () => {
        void conversion.cancel().catch(() => undefined);
        if (narration) void output.cancel().catch(() => undefined);
      };
      signal.addEventListener("abort", cancel, { once: true });
      try {
        if (narration) {
          const source = new AudioBufferSource({ codec: audioCodec, quality: QUALITY_MEDIUM });
          output.addAudioTrack(source);
          await output.start();
          await Promise.all([
            conversion.execute(),
            source.add(narration).then(() => source.close()),
          ]);
          signal.throwIfAborted();
          await output.finalize();
        } else {
          await conversion.execute();
        }
        signal.throwIfAborted();
        if (target.buffer?.byteLength) {
          return { blob: new Blob([target.buffer], { type: mimeType }), extension };
        }
      } catch (error) {
        if (narration) {
          cancel();
          signal.throwIfAborted();
          continue;
        }
        throw error;
      } finally {
        signal.removeEventListener("abort", cancel);
      }
    }

    throw new VideoEditError("Não foi possível exportar esse vídeo com os formatos de áudio e vídeo disponíveis neste navegador. Tente com um MP4 ou no Chrome ou Edge atualizado.");
  } finally {
    input.dispose();
  }
}
