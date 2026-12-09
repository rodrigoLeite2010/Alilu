import { ApiError, createFalClient, ValidationError } from "@fal-ai/client";
import { auth } from "@/auth";
import { getDb } from "@/lib/db/client";
import {
  MAX_NARRATION_CHARACTERS,
  MAX_TRANSCRIPTION_BYTES,
  MAX_TRANSCRIPTION_SECONDS,
  narrationVoices,
  TRANSCRIPTION_SAMPLE_RATE,
  type VideoCaption,
} from "@/lib/videos/editor-speech";

export const maxDuration = 300;

const wavBytesPerSecond = TRANSCRIPTION_SAMPLE_RATE * 2;

function wavDuration(audio: Buffer) {
  if (audio.toString("ascii", 0, 4) !== "RIFF" || audio.toString("ascii", 8, 12) !== "WAVE") return 0;
  let pcm = false;
  for (let offset = 12; offset + 8 <= audio.length;) {
    const name = audio.toString("ascii", offset, offset + 4);
    const size = audio.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > audio.length) return 0;
    if (name === "fmt " && size >= 16) {
      pcm = audio.readUInt16LE(start) === 1
        && audio.readUInt16LE(start + 2) === 1
        && audio.readUInt32LE(start + 4) === TRANSCRIPTION_SAMPLE_RATE
        && audio.readUInt16LE(start + 14) === 16;
    }
    if (name === "data") return pcm && size % 2 === 0 ? size / wavBytesPerSecond : 0;
    offset = start + size + size % 2;
  }
  return 0;
}

function captionsFromChunks(chunks: unknown, duration: number): VideoCaption[] {
  if (!Array.isArray(chunks)) throw new Error("Resposta de transcrição inválida.");
  const captions: VideoCaption[] = [];
  for (const chunk of chunks) {
    if (!chunk || typeof chunk.text !== "string" || !Array.isArray(chunk.timestamp)) continue;
    const [start, end = duration] = chunk.timestamp;
    const text = chunk.text.trim();
    const stop = end === null ? duration : Math.min(end, duration);
    if (text && Number.isFinite(start) && start >= 0 && Number.isFinite(stop) && start < stop) {
      captions.push({ start, end: stop, text });
    }
  }
  captions.sort((a, b) => a.start - b.start);
  return captions.map((caption, index) => ({
    ...caption,
    end: Math.min(caption.end, captions[index + 1]?.start ?? duration),
  })).filter(({ start, end }) => start < end);
}

export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return Response.json({ error: "Entre na sua conta para gerar legendas ou narração." }, { status: 401 });

  const action = new URL(request.url).searchParams.get("action");
  if (action !== "transcribe" && action !== "narrate") {
    return Response.json({ error: "Escolha gerar legendas ou narração." }, { status: 400 });
  }
  const key = process.env.FAL_KEY?.trim();
  if (!key) return Response.json({ error: "A geração de legendas e narração está indisponível no momento." }, { status: 503 });
  if (Number(request.headers.get("content-length")) > MAX_TRANSCRIPTION_BYTES + 4096) {
    return Response.json({ error: "O áudio do trecho é grande demais." }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "Dados da geração inválidos." }, { status: 400 });

  let model: string;
  let input: Record<string, unknown> | undefined;
  let speechFile: File | undefined;
  let duration = 0;
  if (action === "transcribe") {
    const file = form.get("audio");
    if (!(file instanceof File) || file.size > MAX_TRANSCRIPTION_BYTES) {
      return Response.json({ error: "Envie o áudio de um trecho de até 2 minutos." }, { status: 400 });
    }
    const audio = Buffer.from(await file.arrayBuffer());
    duration = wavDuration(audio);
    if (!duration || duration > MAX_TRANSCRIPTION_SECONDS + 1 / TRANSCRIPTION_SAMPLE_RATE) {
      return Response.json({ error: "Não foi possível ler o áudio de um trecho de até 2 minutos." }, { status: 400 });
    }
    model = "fal-ai/wizper";
    speechFile = new File([file], "trecho.wav", { type: "audio/wav" });
  } else {
    const text = form.get("text");
    const voice = form.get("voice");
    if (typeof text !== "string" || !text.trim() || text.length > MAX_NARRATION_CHARACTERS
      || typeof voice !== "string" || !Object.hasOwn(narrationVoices, voice)) {
      return Response.json({ error: `Digite até ${MAX_NARRATION_CHARACTERS} caracteres e escolha uma voz brasileira.` }, { status: 400 });
    }
    model = "fal-ai/kokoro/brazilian-portuguese";
    input = { prompt: text.trim(), voice };
  }

  const timeout = AbortSignal.timeout(270_000);
  const signal = AbortSignal.any([request.signal, timeout]);
  let stage = "quota";
  try {
    const allowed = await getDb()`
      insert into video_editor_speech_limits (user_id) values (${userId})
      on conflict (user_id) do update set
        calls = case when video_editor_speech_limits.window_start <= now() - interval '1 hour'
          then 1 else video_editor_speech_limits.calls + 1 end,
        window_start = case when video_editor_speech_limits.window_start <= now() - interval '1 hour'
          then now() else video_editor_speech_limits.window_start end
      where video_editor_speech_limits.window_start <= now() - interval '1 hour' or video_editor_speech_limits.calls < 20
      returning user_id
    `;
    if (!allowed.length) {
      return Response.json({ error: "Você atingiu o limite de gerações. Tente novamente mais tarde." }, { status: 429 });
    }
    const fal = createFalClient({
      credentials: key,
      fetch: (url, options) => fetch(url, {
        ...options,
        signal: options?.signal ? AbortSignal.any([signal, options.signal]) : signal,
      }),
    });
    if (speechFile) {
      stage = "upload";
      const audioUrl = await fal.storage.upload(speechFile, { lifecycle: { expiresIn: 600 } });
      input = { audio_url: audioUrl, task: "transcribe", language: null, merge_chunks: false };
    }

    stage = "inference";
    const { data: result } = await fal.subscribe(model, {
      input,
      abortSignal: signal,
      startTimeout: 180,
      timeout: 245_000,
      pollInterval: 2000,
      storageSettings: { expiresIn: 600 },
      headers: { "X-Fal-Store-IO": "0" },
    });
    if (action === "transcribe") {
      return Response.json({ captions: captionsFromChunks(result.chunks, duration) });
    }

    stage = "download";
    const url = new URL(result.audio?.url);
    if (url.protocol !== "https:" || url.port || url.username || url.password
      || !(url.hostname === "fal.media" || url.hostname.endsWith(".fal.media"))) {
      throw new Error("URL de narração inválida.");
    }
    const audio = await fetch(url, { signal, redirect: "error" });
    if (!audio.ok || !audio.body) throw new Error(`Áudio da narração retornou ${audio.status}`);
    return new Response(audio.body, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
  } catch (error) {
    const providerStatus = error instanceof ApiError ? error.status : undefined;
    if (!request.signal.aborted) {
      console.error("[video-editor-speech]", {
        action, stage, providerStatus, requestId: error instanceof ApiError ? error.requestId : undefined,
        fields: error instanceof ValidationError && Array.isArray(error.body?.detail)
          ? error.body.detail.map(({ loc, type }) => ({ field: loc?.join("."), type })) : undefined,
        error: error instanceof Error ? error.name : undefined,
      });
    }
    if (timeout.aborted || providerStatus === 504 || (error instanceof Error && error.message.startsWith("Client timed out"))) {
      return Response.json({ error: "O serviço demorou para responder. Tente gerar novamente em alguns instantes." }, { status: 504 });
    }
    if (stage === "inference" && providerStatus === 422) {
      const error = action === "transcribe"
        ? "O serviço recusou o áudio deste trecho. Tente outro trecho do vídeo."
        : "O serviço recusou o texto da narração. Tente ajustar o texto e gerar novamente.";
      return Response.json({ error }, { status: 422 });
    }
    const message = stage === "upload" ? "Não foi possível enviar o áudio para transcrição. Tente novamente."
      : stage === "download" ? "A narração foi gerada, mas o áudio não pôde ser carregado. Tente novamente."
      : "O serviço de legendas e narração está temporariamente indisponível. Tente novamente.";
    return Response.json({ error: message }, { status: 502 });
  }
}
