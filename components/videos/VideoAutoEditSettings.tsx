"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { POST_FONTS } from "@/lib/instagram/fonts";
import { MAX_PARTS, type AutoEditSettings } from "@/lib/videos/auto-edit/auto-edit-config";
import { partLabelPositions, type PartNumbering } from "@/lib/videos/video-text";
import type { AutoEditSaveState, AutoEditStatus } from "./useAutoEditSettings";
import { formatClipTime } from "./VideoClipTimeline";

const controlClass = "w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 min-h-11 disabled:opacity-60";
const rangeClass = "block h-11 w-full cursor-pointer accent-teal-700 disabled:opacity-60";
const colorClass = "block h-11 w-full cursor-pointer rounded-md border border-zinc-300 bg-white p-1 disabled:opacity-60";
const checkClass = "flex min-h-11 cursor-pointer items-center gap-2 text-sm text-zinc-900";
const boxClass = "size-4 shrink-0 accent-teal-700";

interface Props {
  status: AutoEditStatus;
  settings: AutoEditSettings;
  save: AutoEditSaveState;
  /** Duração do trecho a dividir, quando já há um vídeo. */
  duration?: number;
  onChange: (change: Partial<AutoEditSettings>) => void;
  onRestore: () => void;
  onReload: () => void;
}

export function VideoAutoEditSettings({ status, settings, save, duration, onChange, onRestore, onReload }: Props) {
  const { partCount, numbering } = settings;
  const [draft, setDraft] = useState<string>();
  const loading = status === "loading";

  function updateNumbering(change: Partial<PartNumbering>) {
    onChange({ numbering: { ...numbering, ...change } });
  }

  function changePartCount(value: string) {
    setDraft(value);
    const count = Number(value);
    if (Number.isInteger(count) && count >= 1 && count <= MAX_PARTS) onChange({ partCount: count });
  }

  function slider(label: string, key: "size" | "outlineWidth" | "opacity" | "marginX" | "marginY", min: number, max: number, scale = 1) {
    const value = Math.round(numbering[key] * scale);
    return (
      <label className="block text-sm text-zinc-700">
        <span className="flex justify-between gap-2"><span>{label}</span><span className="tabular-nums text-zinc-600">{value}%</span></span>
        <input type="range" min={min} max={max} value={value} className={rangeClass}
          onChange={(event) => updateNumbering({ [key]: event.target.valueAsNumber / scale })} />
      </label>
    );
  }

  return (
    <section className="space-y-3 py-4" aria-labelledby="editor-auto-heading">
      <h2 id="editor-auto-heading" className="text-base font-semibold text-zinc-900">Configurações de edição automática</h2>

      <fieldset disabled={loading} className="min-w-0 space-y-3">
        <label className={checkClass}>
          <input type="checkbox" className={boxClass} checked={settings.autoProcess} onChange={(event) => onChange({ autoProcess: event.target.checked })} />
          <span className="font-medium">Processar automaticamente ao importar</span>
        </label>
        <p className="text-xs text-zinc-600">Ao escolher um vídeo, as partes são geradas com estas configurações e com o logo salvo. Desligue para editar antes.</p>

        <div>
          <label htmlFor="editor-part-count" className="mb-1 block text-sm text-zinc-700">Quantidade de partes</label>
          <input id="editor-part-count" type="number" inputMode="numeric" min={1} max={MAX_PARTS} step={1} value={draft ?? partCount}
            onChange={(event) => changePartCount(event.target.value)} onBlur={() => setDraft(undefined)}
            className={controlClass} aria-describedby="editor-part-duration" />
          <p id="editor-part-duration" className="mt-1 text-xs text-zinc-600">
            {duration ? `Cada parte terá cerca de ${formatClipTime(duration / partCount).slice(0, -4)}.` : `De 1 a ${MAX_PARTS}, com durações iguais.`}
          </p>
        </div>

        <label className={checkClass}>
          <input type="checkbox" className={boxClass} checked={numbering.enabled} onChange={(event) => updateNumbering({ enabled: event.target.checked })} />
          <span className="font-medium">Numerar as partes (Parte 1, Parte 2…)</span>
        </label>

        {numbering.enabled && (
          <details className="rounded-md border border-zinc-200 px-3">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-zinc-900">Aparência da numeração</summary>
            <div className="space-y-3 pb-3">
              <label className="block space-y-1 text-sm text-zinc-700">
                <span>Fonte da numeração</span>
                <select className={controlClass} value={numbering.fontId} onChange={(event) => updateNumbering({ fontId: event.target.value })}>
                  {POST_FONTS.map((font) => <option key={font.id} value={font.id}>{font.label}</option>)}
                </select>
              </label>
              <label className={checkClass}>
                <input type="checkbox" className={boxClass} checked={numbering.bold} onChange={(event) => updateNumbering({ bold: event.target.checked })} />
                Negrito
              </label>
              <label className="block space-y-1 text-sm text-zinc-700">
                <span>Posição da numeração</span>
                <select className={controlClass} value={numbering.position}
                  onChange={(event) => updateNumbering({ position: event.target.value as PartNumbering["position"] })}>
                  {Object.entries(partLabelPositions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                {slider("Tamanho", "size", 3, 20)}
                {slider("Opacidade", "opacity", 10, 100, 100)}
                {slider("Margem lateral", "marginX", 0, 40)}
                {slider("Margem vertical", "marginY", 0, 40)}
                <label className="block text-sm text-zinc-700">
                  <span>Cor do texto</span>
                  <input type="color" className={colorClass} value={numbering.color} onChange={(event) => updateNumbering({ color: event.target.value })} />
                </label>
                <label className="block text-sm text-zinc-700">
                  <span>Cor do contorno</span>
                  <input type="color" className={colorClass} value={numbering.outlineColor} onChange={(event) => updateNumbering({ outlineColor: event.target.value })} />
                </label>
              </div>
              {slider("Espessura do contorno", "outlineWidth", 0, 30)}
              <label className={checkClass}>
                <input type="checkbox" className={boxClass} checked={numbering.background !== null}
                  onChange={(event) => updateNumbering({ background: event.target.checked ? "#18181b" : null })} />
                Usar cor de fundo
              </label>
              {numbering.background !== null && (
                <label className="block text-sm text-zinc-700">
                  <span>Cor de fundo</span>
                  <input type="color" className={colorClass} value={numbering.background} onChange={(event) => updateNumbering({ background: event.target.value })} />
                </label>
              )}
            </div>
          </details>
        )}

        <Button type="button" variant="ghost" className="disabled:cursor-not-allowed disabled:opacity-50" onClick={() => {
          if (window.confirm("Restaurar as configurações padrão? O logo salvo também será removido.")) onRestore();
        }}>Restaurar configurações padrão</Button>
      </fieldset>

      {loading && <p role="status" className="text-xs text-zinc-600">Carregando suas configurações…</p>}
      {status === "guest" && (
        <p className="text-xs text-zinc-600">
          <a href="/entrar?callbackUrl=%2Fvideos%2Feditor" className="font-medium text-teal-800 underline">Entre no Alilu</a> para guardar estas configurações e o logo para os próximos vídeos.
        </p>
      )}
      {status === "error" && (
        <div role="alert" className="text-sm text-red-700">
          <p>Não foi possível carregar suas configurações salvas. O que você mudar agora não será salvo.</p>
          <Button type="button" variant="ghost" onClick={onReload}>Tentar carregar novamente</Button>
        </div>
      )}
      {status === "ready" && (save.state === "error" ? (
        <p role="alert" className="text-sm text-red-700">
          {save.message} {save.needsLogin && <a href="/entrar?callbackUrl=%2Fvideos%2Feditor" className="underline">Entrar no Alilu</a>}
        </p>
      ) : (
        <p role="status" className="text-xs text-zinc-600">
          {save.state === "saving" ? "Salvando…" : save.state === "saved" ? "Configurações salvas na sua conta." : "As alterações são salvas automaticamente na sua conta."}
        </p>
      ))}
    </section>
  );
}
