import { VideoEditError } from "./edit-video";

export interface PartRange {
  /** Começa em 1, como em "Parte 1". */
  number: number;
  start: number;
  end: number;
}

export const partLabel = (number: number) => `Parte ${number}`;

/** Trechos contíguos: o fim de cada parte é exatamente o início da seguinte. */
export function rangesFromBoundaries(boundaries: readonly number[]): PartRange[] {
  return boundaries.slice(1).map((end, index) => ({ number: index + 1, start: boundaries[index], end }));
}

export function equalBoundaries(start: number, end: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, index) => index === count ? end : start + (end - start) * index / count);
}

/** Um quadro mais longo que isto é imagem parada: cortar no meio dele não repete movimento. */
const MAX_FRAME_SHIFT_SECONDS = 0.1;

/**
 * Divide o trecho em partes de duração aproximadamente igual, com cada
 * corte ajustado para o início de um quadro. Sem o ajuste, o quadro sob o
 * corte apareceria no fim de uma parte e de novo no início da outra.
 */
export async function planParts(file: File, start: number, end: number, count: number): Promise<PartRange[]> {
  const boundaries = equalBoundaries(start, end, count);
  const { BlobSource, EncodedPacketSink, Input, MP4, QTFF, WEBM } = await import("mediabunny");
  const input = new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new VideoEditError("O arquivo escolhido não contém um vídeo.");
    const sink = new EncodedPacketSink(track);
    for (let index = 1; index < count; index += 1) {
      const frame = await sink.getPacket(boundaries[index], { metadataOnly: true });
      if (frame && boundaries[index] - frame.timestamp < MAX_FRAME_SHIFT_SECONDS) boundaries[index] = frame.timestamp;
    }
  } finally {
    input.dispose();
  }
  if (boundaries.some((boundary, index) => index > 0 && boundary <= boundaries[index - 1])) {
    throw new VideoEditError(`O trecho é curto demais para ser dividido em ${count} partes.`);
  }
  return rangesFromBoundaries(boundaries);
}

/** video_original_parte_01.mp4 */
export function partFileName(originalName: string, number: number, extension: string) {
  return `${safeBaseName(originalName)}_parte_${String(number).padStart(2, "0")}.${extension}`;
}

export function partsZipName(originalName: string) {
  return `${safeBaseName(originalName)}_partes.zip`;
}

function safeBaseName(name: string) {
  return name
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100) || "video";
}

/**
 * Pedaço da narração que cabe à parte. Depois do fim da narração, devolve
 * um silêncio curto: a narração substitui o áudio original no vídeo todo.
 */
export function sliceNarration(narration: AudioBuffer, from: number, to: number): AudioBuffer {
  const { numberOfChannels, sampleRate } = narration;
  const first = Math.min(narration.length, Math.round(from * sampleRate));
  const last = Math.min(narration.length, Math.round(to * sampleRate));
  const slice = new AudioBuffer({ numberOfChannels, sampleRate, length: Math.max(last - first, Math.round(sampleRate / 10)) });
  for (let channel = 0; channel < numberOfChannels; channel += 1) {
    slice.copyToChannel(narration.getChannelData(channel).subarray(first, last), channel);
  }
  return slice;
}
