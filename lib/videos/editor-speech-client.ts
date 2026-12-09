import { MAX_TRANSCRIPTION_SECONDS, TRANSCRIPTION_SAMPLE_RATE, type NarrationVoice, type VideoCaption } from "./editor-speech";

export class EditorSpeechError extends Error {
  constructor(message: string, readonly needsLogin = false) {
    super(message);
  }
}

async function requestSpeech(action: "transcribe" | "narrate", body: BodyInit, signal: AbortSignal) {
  const response = await fetch(`/api/videos/editor/speech?action=${action}`, { method: "POST", body, signal });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new EditorSpeechError(data?.error || "Não foi possível concluir a geração. Tente novamente.", response.status === 401);
  }
  return response;
}

export async function transcribeVideo(
  file: File, start: number, end: number, signal: AbortSignal, onPart: (part: number, total: number) => void,
): Promise<VideoCaption[]> {
  const { BlobSource, BufferTarget, Conversion, Input, MP4, Output, QTFF, WavOutputFormat, WEBM } = await import("mediabunny");
  const input = new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new EditorSpeechError("O vídeo não tem uma faixa de áudio.");

    const audioStart = Math.max(start, await track.getFirstTimestamp());
    const audioEnd = Math.min(end, await track.computeDuration());
    const captions: VideoCaption[] = [];
    const partCount = Math.ceil((audioEnd - audioStart) / MAX_TRANSCRIPTION_SECONDS);

    for (let part = 0; part < partCount; part++) {
      signal.throwIfAborted();
      onPart(part + 1, partCount);
      const partStart = audioStart + part * MAX_TRANSCRIPTION_SECONDS;
      const partEnd = Math.min(audioEnd, partStart + MAX_TRANSCRIPTION_SECONDS);
      const target = new BufferTarget();
      const conversion = await Conversion.init({
        input,
        output: new Output({ format: new WavOutputFormat(), target }),
        tracks: "primary",
        trim: { start: partStart, end: partEnd },
        video: { discard: true },
        audio: { codec: "pcm-s16", sampleRate: TRANSCRIPTION_SAMPLE_RATE, numberOfChannels: 1 },
        tags: {},
        showWarnings: false,
      });
      if (!conversion.isValid) throw new EditorSpeechError("Não foi possível ler o áudio deste vídeo. Tente um MP4 com áudio AAC no Chrome ou Edge.");

      const cancel = () => { void conversion.cancel().catch(() => undefined); };
      signal.addEventListener("abort", cancel, { once: true });
      try {
        signal.throwIfAborted();
        await conversion.execute();
      } finally {
        signal.removeEventListener("abort", cancel);
      }
      signal.throwIfAborted();
      if (!target.buffer || target.buffer.byteLength <= 44) continue;

      const form = new FormData();
      form.set("audio", new Blob([target.buffer], { type: "audio/wav" }), "trecho.wav");
      const response = await requestSpeech("transcribe", form, signal);
      const result: { captions: VideoCaption[] } = await response.json();
      for (const caption of result.captions) {
        const startTime = partStart + caption.start;
        const endTime = Math.min(partEnd, partStart + caption.end);
        if (startTime < endTime) captions.push({ ...caption, start: startTime, end: endTime });
      }
    }
    return captions;
  } finally {
    input.dispose();
  }
}

export async function generateNarration(text: string, voice: NarrationVoice, signal: AbortSignal) {
  const form = new FormData();
  form.set("text", text);
  form.set("voice", voice);
  const response = await requestSpeech("narrate", form, signal);
  const blob = await response.blob();
  const context = new OfflineAudioContext(1, 1, 48_000);
  const buffer = await context.decodeAudioData(await blob.arrayBuffer());
  signal.throwIfAborted();
  return { blob, buffer };
}
