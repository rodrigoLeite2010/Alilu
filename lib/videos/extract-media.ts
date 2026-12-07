import type { Input } from "mediabunny";

export const MAX_EXTRACT_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_AUDIO_SECONDS = 300;

async function openVideo(file: File): Promise<Input> {
  if (file.size > MAX_EXTRACT_VIDEO_BYTES) throw new Error("Escolha um vídeo de até 100 MB.");
  const { BlobSource, Input, MP4, QTFF, WEBM } = await import("mediabunny");
  return new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });
}

export async function inspectVideoForExtraction(file: File) {
  const input = await openVideo(file);
  try {
    if (!(await input.getPrimaryVideoTrack())) throw new Error("Escolha um arquivo de vídeo MP4, MOV ou WebM.");
    const duration = await input.computeDuration();
    if (!Number.isFinite(duration) || duration <= 0) throw new Error("Não foi possível determinar a duração do vídeo.");
    return duration;
  } finally {
    input.dispose();
  }
}

export async function extractVideoAudio(file: File): Promise<Blob> {
  const { BufferTarget, Conversion, Output, WavOutputFormat } = await import("mediabunny");
  const input = await openVideo(file);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error("O vídeo não contém uma faixa de áudio.");
    const duration = await track.computeDuration();
    if (!Number.isFinite(duration) || duration > MAX_AUDIO_SECONDS) throw new Error("A faixa de áudio pode ter até 5 minutos.");
    const target = new BufferTarget();
    const conversion = await Conversion.init({
      input, output: new Output({ format: new WavOutputFormat(), target }), tracks: "primary",
      video: { discard: true }, audio: { codec: "pcm-s16", sampleRate: 48000, numberOfChannels: 2 },
      tags: {}, showWarnings: false,
    });
    if (!conversion.isValid) {
      await conversion.cancel();
      throw new Error("Este navegador não conseguiu decodificar o áudio. Tente outro vídeo ou navegador.");
    }
    await conversion.execute();
    if (!target.buffer?.byteLength) throw new Error("Não foi possível gerar o WAV.");
    return new Blob([target.buffer], { type: "audio/wav" });
  } finally {
    input.dispose();
  }
}

export async function extractVideoFrame(file: File, seconds: number): Promise<Blob> {
  if (!Number.isFinite(seconds) || seconds < 0) throw new Error("Informe um tempo válido em segundos.");
  const { CanvasSink } = await import("mediabunny");
  const input = await openVideo(file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error("Este navegador não conseguiu decodificar a imagem do vídeo.");
    const first = await track.getFirstTimestamp();
    const end = await track.computeDuration();
    if (seconds > end - first) throw new Error("Escolha um tempo dentro da duração do vídeo.");
    const displayWidth = await track.getDisplayWidth();
    const displayHeight = await track.getDisplayHeight();
    const scale = Math.min(1, 3840 / Math.max(displayWidth, displayHeight));
    const sink = new CanvasSink(track, { width: Math.max(1, Math.round(displayWidth * scale)), poolSize: 1 });
    const frame = await sink.getCanvas(first + seconds);
    if (!frame) throw new Error("Não há um quadro disponível nesse instante.");
    if ("convertToBlob" in frame.canvas) return await frame.canvas.convertToBlob({ type: "image/png" });
    const canvas = frame.canvas;
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Não foi possível gerar a imagem."));
    }, "image/png"));
  } finally {
    input.dispose();
  }
}
