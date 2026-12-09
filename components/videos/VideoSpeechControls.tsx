"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { Button } from "@/components/ui/Button";
import {
  captionsForNarration,
  MAX_NARRATION_CHARACTERS,
  narrationVoices,
  type NarrationVoice,
  type VideoCaption,
} from "@/lib/videos/editor-speech";
import { EditorSpeechError, generateNarration, transcribeVideo } from "@/lib/videos/editor-speech-client";

export type EditorSpeech =
  | { kind: "captions"; captions: VideoCaption[] }
  | { kind: "narration"; captions: VideoCaption[]; audio: AudioBuffer; blob: Blob };

type SpeechAction = EditorSpeech["kind"];

interface Props {
  file?: File;
  range?: { start: number; end: number };
  speech?: EditorSpeech;
  narrationUrl?: string;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onSpeechChange: (speech?: EditorSpeech) => void;
  onListen: () => void;
  listenRef: Ref<HTMLAudioElement>;
}

const field = "block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 disabled:opacity-60";
const seconds = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export function VideoSpeechControls({ file, range, speech, narrationUrl, busy, onBusyChange, onSpeechChange, onListen, listenRef }: Props) {
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<NarrationVoice>("pf_dora");
  const [action, setAction] = useState<SpeechAction>();
  const [partStatus, setPartStatus] = useState("");
  const [error, setError] = useState<EditorSpeechError>();
  const [message, setMessage] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  async function generate(kind: SpeechAction) {
    if (!file || !range || job.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    job.current = controller;
    onBusyChange(true);
    setAction(kind);
    setPartStatus("");
    setError(undefined);
    setMessage("");
    try {
      if (kind === "captions") {
        const captions = await transcribeVideo(file, range.start, range.end, signal, (part, total) => {
          setPartStatus(total > 1 ? ` Parte ${part} de ${total}.` : "");
        });
        signal.throwIfAborted();
        if (!captions.length) {
          setMessage("Nenhuma fala foi encontrada no trecho selecionado.");
          return;
        }
        onSpeechChange({ kind, captions });
        setMessage("Legendas geradas. Você pode revisar o texto abaixo.");
      } else {
        const script = text.trim();
        const { blob, buffer } = await generateNarration(script, voice, signal);
        signal.throwIfAborted();
        onSpeechChange({ kind, blob, audio: buffer, captions: captionsForNarration(script, buffer.duration) });
        setMessage("Narração gerada.");
      }
    } catch (cause) {
      if (!signal.aborted) {
        setError(cause instanceof EditorSpeechError ? cause : new EditorSpeechError("Não foi possível concluir a geração. Tente novamente."));
      }
    } finally {
      if (!signal.aborted) {
        job.current = null;
        setAction(undefined);
        onBusyChange(false);
      }
    }
  }

  function cancel() {
    job.current?.abort();
    job.current = null;
    setAction(undefined);
    onBusyChange(false);
    setMessage("Geração cancelada.");
  }

  return (
    <section className="space-y-4 py-4" aria-labelledby="editor-speech-heading">
      <h2 id="editor-speech-heading" className="text-base font-semibold text-zinc-900">Legendas e narração</h2>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-zinc-900">Legendas automáticas</h3>
        <p className="text-xs text-zinc-600">O áudio do trecho selecionado é enviado para gerar legendas com os tempos de cada fala.</p>
        <Button type="button" variant="secondary" disabled={!range || busy} onClick={() => void generate("captions")}>
          Gerar legendas do áudio
        </Button>
        {speech?.kind === "captions" && (
          <details className="rounded-md border border-zinc-200 p-2">
            <summary className="cursor-pointer text-sm font-medium text-zinc-900">Revisar legendas ({speech.captions.length})</summary>
            <ol className="mt-2 max-h-64 space-y-2 overflow-y-auto">
              {speech.captions.map((caption, index) => (
                <li key={caption.start}>
                  <label className="block space-y-1 text-xs text-zinc-600">
                    <span>{seconds.format(caption.start)} s – {seconds.format(caption.end)} s</span>
                    <textarea rows={2} className={field} value={caption.text} disabled={busy} onChange={(event) => {
                      const updatedText = event.target.value;
                      onSpeechChange({ kind: "captions", captions: speech.captions.map((item, itemIndex) => (
                        index === itemIndex ? { ...item, text: updatedText } : item
                      )) });
                    }} />
                  </label>
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>

      <div className="space-y-2 border-t border-zinc-200 pt-4">
        <h3 className="text-sm font-semibold text-zinc-900">Narração em português brasileiro</h3>
        <label className="block space-y-1 text-sm text-zinc-700">
          <span>Texto da legenda e da narração</span>
          <textarea rows={4} className={field} maxLength={MAX_NARRATION_CHARACTERS} value={text} disabled={!file || busy}
            onChange={(event) => setText(event.target.value)} />
        </label>
        <p className="text-right text-xs text-zinc-600">{text.length}/{MAX_NARRATION_CHARACTERS} caracteres</p>
        <label className="block space-y-1 text-sm text-zinc-700">
          <span>Voz brasileira</span>
          <select className={field} value={voice} disabled={!file || busy}
            onChange={(event) => setVoice(event.target.value as NarrationVoice)}>
            {Object.entries(narrationVoices).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <p className="text-xs text-zinc-600">A voz gerada por IA substitui o áudio original. O texto aparece em legendas com tempos aproximados, a partir do início do corte.</p>
        <Button type="button" variant="secondary" disabled={!range || !text.trim() || busy} onClick={() => void generate("narration")}>
          Gerar narração e legendas
        </Button>
        {speech?.kind === "narration" && narrationUrl && (
          <div className="space-y-1">
            <p className="text-xs text-zinc-600">Duração da narração {seconds.format(speech.audio.duration)} s</p>
            <audio key={narrationUrl} ref={listenRef} src={narrationUrl} controls preload="metadata" aria-label="Ouvir narração gerada"
              className="w-full" onPlay={onListen} />
          </div>
        )}
      </div>
      {action && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-sm text-zinc-700">{action === "captions" ? `Gerando legendas…${partStatus}` : "Gerando narração…"}</p>
          <Button type="button" variant="ghost" onClick={cancel}>Cancelar geração</Button>
        </div>
      )}
      {message && <p role="status" className="text-sm text-zinc-700">{message}</p>}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error.message} {error.needsLogin && <a href="/entrar?callbackUrl=%2Fvideos%2Feditor" className="underline">Entrar no Alilu</a>}
        </p>
      )}
      {speech && <Button type="button" variant="ghost" disabled={busy} onClick={() => { onSpeechChange(); setMessage(""); }}>
        {speech.kind === "narration" ? "Remover narração e suas legendas" : "Remover legendas"}
      </Button>}
    </section>
  );
}
