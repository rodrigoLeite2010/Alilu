"use client";

import { useEffect, useId } from "react";
import {
  TIKTOK_CAPTION_MAX_LENGTH,
  TIKTOK_MODE_LABEL,
  TIKTOK_PRIVACY_LABEL,
  formatSeconds,
  tiktokCommercialLabelNotice,
  tiktokDeclaration,
  type TikTokPostMode,
  type TikTokPostSettings,
  type TikTokPrivacyLevel,
} from "@/lib/tiktok/tiktok-rules";
import { tiktokAccountLabel, useTikTokCreatorInfo, type ConnectedTikTokAccount } from "./tiktok-client";

/**
 * Controles OBRIGATÓRIOS do TikTok antes de publicar (Content Sharing
 * Guidelines): conta de destino (apelido/foto do creator_info consultado
 * agora), visibilidade SEM valor padrão, interações desligadas por padrão
 * (e bloqueadas quando a conta as desativou), divulgação comercial,
 * conteúdo gerado por IA, legenda editável e consentimento explícito.
 * A prévia é o próprio player de vídeo da tela.
 */

export interface TikTokSettingsValue {
  settings: TikTokPostSettings;
  consent: boolean;
  customCaption: boolean;
  caption: string;
  hashtags: string;
}

export function TikTokPublishSettings({
  account,
  value,
  onChange,
  audited,
  mainCaption,
  videoDurationSeconds,
  disabled,
  scheduling,
}: {
  account: ConnectedTikTokAccount;
  value: TikTokSettingsValue;
  onChange: (value: TikTokSettingsValue) => void;
  /** false = app ainda não auditado: publicação direta só "Somente eu". */
  audited: boolean;
  /** Legenda principal (Instagram) — reaproveitada quando não há legenda própria. */
  mainCaption?: string;
  videoDurationSeconds?: number | null;
  disabled?: boolean;
  /** true quando a tela vai agendar (texto do consentimento menciona o horário). */
  scheduling?: boolean;
}) {
  const ids = { privacy: useId(), caption: useId(), hashtags: useId() };
  const creatorState = useTikTokCreatorInfo(account.modes.includes("direct") ? account.id : null);
  const creator = creatorState.status === "ready" ? creatorState.creator : null;
  const { settings } = value;
  const modes = account.modes;

  // Modalidade indisponível na conta → troca para a disponível (nunca publica numa modalidade não autorizada).
  useEffect(() => {
    if (modes.length > 0 && !modes.includes(settings.mode)) {
      onChange({ ...value, settings: { ...settings, mode: modes[0] }, consent: false });
    }
  }, [modes, settings, value, onChange]);

  // A conta desativou alguma interação: desliga a escolha (fica cinza).
  useEffect(() => {
    if (!creator) return;
    const next = { ...settings };
    let changed = false;
    if (creator.commentDisabled && next.allowComment) {
      next.allowComment = false;
      changed = true;
    }
    if (creator.duetDisabled && next.allowDuet) {
      next.allowDuet = false;
      changed = true;
    }
    if (creator.stitchDisabled && next.allowStitch) {
      next.allowStitch = false;
      changed = true;
    }
    if (next.privacyLevel && !creator.privacyLevelOptions.includes(next.privacyLevel)) {
      next.privacyLevel = null;
      changed = true;
    }
    if (changed) onChange({ ...value, settings: next, consent: false });
  }, [creator, settings, value, onChange]);

  // Qualquer mudança de configuração exige consentimento de novo.
  function update(patch: Partial<TikTokPostSettings>) {
    onChange({ ...value, settings: { ...settings, ...patch }, consent: false });
  }

  const direct = settings.mode === "direct";
  const maxDuration = creator?.maxVideoPostDurationSec ?? null;
  const tooLong = direct && maxDuration !== null && videoDurationSeconds != null && videoDurationSeconds > maxDuration + 0.5;
  const creatorBlocked = direct && creatorState.status === "error";
  const label = creator?.nickname ?? account.displayName ?? tiktokAccountLabel(account);
  const declaration = tiktokDeclaration(settings);
  const commercialNotice = tiktokCommercialLabelNotice(settings);
  const privacyOptions = (creator?.privacyLevelOptions ?? []) as TikTokPrivacyLevel[];

  return (
    <div className="space-y-2 rounded-md border border-zinc-200 bg-zinc-50 p-2.5 text-xs text-zinc-700" aria-label="Configurações do TikTok">
      <div className="flex items-center gap-2">
        {creator?.avatarUrl || account.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatar temporário do TikTok (URL assinada, expira em 2 h)
          <img src={creator?.avatarUrl ?? account.avatarUrl ?? ""} alt="" className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" />
        ) : null}
        <p>
          Publicar no TikTok como <strong className="text-zinc-900">{label}</strong>
          {creator?.username ? <span className="text-zinc-500"> (@{creator.username})</span> : null}
        </p>
      </div>

      {modes.length > 1 ? (
        <fieldset className="space-y-1">
          <legend className="font-medium text-zinc-800">Como enviar</legend>
          {modes.map((mode: TikTokPostMode) => (
            <label key={mode} className="flex items-center gap-2">
              <input
                type="radio"
                name={`tiktok-mode-${account.id}`}
                className="accent-zinc-900"
                checked={settings.mode === mode}
                disabled={disabled}
                onChange={() => update({ mode })}
              />
              {TIKTOK_MODE_LABEL[mode]}
            </label>
          ))}
        </fieldset>
      ) : null}

      {!direct ? (
        <p className="rounded bg-violet-50 px-2 py-1 text-violet-900">
          O vídeo será enviado para a sua caixa de entrada no app do TikTok. A publicação só acontece quando você abrir a notificação no
          app, revisar e publicar por lá.
        </p>
      ) : null}

      {direct && creatorState.status === "loading" ? <p className="text-zinc-500">Consultando a conta do TikTok…</p> : null}
      {creatorBlocked ? (
        <p role="alert" className="text-red-700">
          {creatorState.message}
        </p>
      ) : null}

      {direct && creator ? (
        <>
          {!audited ? (
            <p className="rounded bg-amber-50 px-2 py-1 text-amber-900">
              O Alilu ainda está em análise pelo TikTok. Até a aprovação, a publicação direta só pode ser privada (Somente eu) e a conta TikTok
              precisa estar como privada.
            </p>
          ) : null}
          <label htmlFor={ids.privacy} className="block font-medium text-zinc-800">
            Quem pode ver este vídeo
          </label>
          <select
            id={ids.privacy}
            value={settings.privacyLevel ?? ""}
            disabled={disabled}
            onChange={(event) => update({ privacyLevel: (event.target.value || null) as TikTokPrivacyLevel | null })}
            className="h-9 w-full rounded-md border border-zinc-300 bg-white px-2 text-sm text-zinc-900"
          >
            <option value="">Selecione a visibilidade…</option>
            {privacyOptions.map((option) => {
              const brandedPrivate = option === "SELF_ONLY" && settings.commercialContent && settings.brandedContent;
              const lockedByAudit = !audited && option !== "SELF_ONLY";
              return (
                <option
                  key={option}
                  value={option}
                  disabled={brandedPrivate || lockedByAudit}
                  title={brandedPrivate ? "Conteúdo de parceria paga não pode ter visibilidade privada." : lockedByAudit ? "Disponível após a aprovação do Alilu pelo TikTok." : undefined}
                >
                  {TIKTOK_PRIVACY_LABEL[option]}
                  {brandedPrivate ? " — indisponível para parceria paga" : lockedByAudit ? " — após aprovação do app" : ""}
                </option>
              );
            })}
          </select>

          <fieldset className="space-y-1">
            <legend className="font-medium text-zinc-800">Permitir que outras pessoas</legend>
            {(
              [
                ["allowComment", "Comentem", creator.commentDisabled],
                ["allowDuet", "Façam Dueto", creator.duetDisabled],
                ["allowStitch", "Façam Costura (Stitch)", creator.stitchDisabled],
              ] as const
            ).map(([key, text, blocked]) => (
              <label key={key} className={`flex items-center gap-2 ${blocked ? "text-zinc-400" : ""}`}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-zinc-900"
                  checked={settings[key]}
                  disabled={disabled || blocked}
                  onChange={(event) => update({ [key]: event.target.checked })}
                />
                {text}
                {blocked ? <span>(desativado nas configurações da sua conta TikTok)</span> : null}
              </label>
            ))}
          </fieldset>

          {maxDuration ? (
            <p className={tooLong ? "text-red-700" : "text-zinc-500"}>
              Esta conta aceita vídeos de até {formatSeconds(maxDuration)}
              {videoDurationSeconds ? ` — este vídeo tem ${formatSeconds(videoDurationSeconds)}` : ""}.
            </p>
          ) : null}
        </>
      ) : null}

      <fieldset className="space-y-1">
        <label className="flex items-center gap-2 font-medium text-zinc-800">
          <input
            type="checkbox"
            className="h-4 w-4 accent-zinc-900"
            checked={settings.commercialContent}
            disabled={disabled}
            onChange={(event) => update({ commercialContent: event.target.checked, brandOrganic: false, brandedContent: false })}
          />
          Divulgar conteúdo comercial
        </label>
        {settings.commercialContent ? (
          <div className="space-y-1 pl-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-zinc-900"
                checked={settings.brandOrganic}
                disabled={disabled}
                onChange={(event) => update({ brandOrganic: event.target.checked })}
              />
              Sua marca (você promove o próprio negócio)
            </label>
            <label className="flex items-center gap-2" title={settings.privacyLevel === "SELF_ONLY" ? "Conteúdo de parceria paga não pode ter visibilidade privada." : undefined}>
              <input
                type="checkbox"
                className="h-4 w-4 accent-zinc-900"
                checked={settings.brandedContent}
                disabled={disabled || (direct && settings.privacyLevel === "SELF_ONLY")}
                onChange={(event) => update({ brandedContent: event.target.checked })}
              />
              Conteúdo de marca (parceria paga com terceiros)
            </label>
            {direct && settings.privacyLevel === "SELF_ONLY" ? (
              <p className="text-zinc-500">Conteúdo de parceria paga não pode ter visibilidade privada.</p>
            ) : null}
            {!settings.brandOrganic && !settings.brandedContent ? (
              <p className="text-amber-800">Indique se o conteúdo promove você, um terceiro ou os dois.</p>
            ) : null}
            {commercialNotice ? <p className="text-zinc-600">{commercialNotice}</p> : null}
          </div>
        ) : null}
      </fieldset>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="h-4 w-4 accent-zinc-900"
          checked={settings.isAigc}
          disabled={disabled}
          onChange={(event) => update({ isAigc: event.target.checked })}
        />
        Conteúdo gerado por inteligência artificial (o TikTok exibirá o rótulo)
      </label>

      <div className="space-y-1">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4 accent-zinc-900"
            checked={value.customCaption}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                ...value,
                customCaption: event.target.checked,
                caption: event.target.checked && !value.caption ? (mainCaption ?? "") : value.caption,
                consent: false,
              })
            }
          />
          Legenda própria para o TikTok
        </label>
        {value.customCaption ? (
          <>
            <label htmlFor={ids.caption} className="sr-only">
              Legenda do TikTok
            </label>
            <textarea
              id={ids.caption}
              value={value.caption}
              maxLength={TIKTOK_CAPTION_MAX_LENGTH}
              disabled={disabled}
              rows={3}
              onChange={(event) => onChange({ ...value, caption: event.target.value, consent: false })}
              className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
            />
            <label htmlFor={ids.hashtags} className="block text-zinc-700">
              Hashtags do TikTok
            </label>
            <input
              id={ids.hashtags}
              value={value.hashtags}
              disabled={disabled}
              placeholder="#curiosidades #alilu"
              onChange={(event) => onChange({ ...value, hashtags: event.target.value, consent: false })}
              className="h-9 w-full rounded-md border border-zinc-300 bg-white px-2 text-sm text-zinc-900"
            />
          </>
        ) : (
          <p className="text-zinc-500">Usa a mesma legenda e hashtags do Instagram.</p>
        )}
      </div>

      <label className="flex items-start gap-2 rounded bg-white px-2 py-1.5">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-zinc-900"
          checked={value.consent}
          disabled={disabled || creatorBlocked || tooLong}
          onChange={(event) => onChange({ ...value, consent: event.target.checked })}
        />
        <span>
          Autorizo o Alilu a enviar este vídeo para a conta <strong>{label}</strong> no TikTok com as configurações acima
          {scheduling ? ", no horário agendado (as configurações são conferidas de novo antes do envio)" : ""}. {declaration.text}{" "}
          {declaration.links.map((link, index) => (
            <span key={link.href}>
              {index > 0 ? " · " : ""}
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="underline">
                {link.label}
              </a>
            </span>
          ))}
        </span>
      </label>
      <p className="text-zinc-500">Depois do envio, o TikTok pode levar alguns minutos para processar o vídeo antes de ele aparecer no perfil.</p>
    </div>
  );
}

/** Legenda final do TikTok (null = usa a principal). */
export function tiktokCaptionFrom(value: Pick<TikTokSettingsValue, "customCaption" | "caption" | "hashtags">): string | null {
  if (!value.customCaption) return null;
  const text = [value.caption.trim(), value.hashtags.trim()].filter(Boolean).join("\n\n");
  return text || null;
}
