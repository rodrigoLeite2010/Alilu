import { DEFAULT_FONT_ID, isPostFontId } from "@/lib/instagram/fonts";
import { MIN_WATERMARK_SCALE, watermarkPositions, type AnchoredWatermark, type WatermarkPosition } from "../edit-video";
import { defaultPartNumbering, partLabelPositions, type PartNumbering } from "../video-text";

/**
 * Configurações de edição automática do editor de vídeo — tipos, padrões e
 * normalização compartilhados entre a tela e o servidor (sem banco).
 */

export const MAX_PARTS = 50;
/** Abaixo do limite de 4,5 MB de corpo das Vercel Functions. */
export const MAX_LOGO_BYTES = 4 * 1024 * 1024;

export interface AutoEditSettings {
  partCount: number;
  autoProcess: boolean;
  numbering: PartNumbering;
  logo: {
    /** Canto pré-definido ou posição livre, sempre proporcional ao quadro. */
    placement: WatermarkPosition | AnchoredWatermark;
    opacity: number;
    visible: boolean;
  };
}

export interface AutoEditSettingsDto {
  authenticated: boolean;
  settings: AutoEditSettings;
  /** Nome do arquivo do logotipo salvo; null = nenhum. O conteúdo vem de /api/videos/editor/settings/logo. */
  logoFileName: string | null;
}

export const defaultAutoEditSettings: AutoEditSettings = {
  partCount: 5,
  autoProcess: false,
  numbering: defaultPartNumbering,
  logo: { placement: "bottom-right", opacity: 1, visible: true },
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function number(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function bool(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function color(value: unknown, fallback: string) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

/** Valores ausentes viram o padrão e valores fora do limite são corrigidos. Nunca confiar no que vem do navegador. */
export function normalizeAutoEditSettings(raw: unknown): AutoEditSettings {
  const input = record(raw);
  const numbering = record(input.numbering);
  const logo = record(input.logo);
  const placement = record(logo.placement);
  const defaults = defaultAutoEditSettings;
  const text = defaults.numbering;

  return {
    partCount: Math.round(number(input.partCount, 1, MAX_PARTS, defaults.partCount)),
    autoProcess: bool(input.autoProcess, defaults.autoProcess),
    numbering: {
      enabled: bool(numbering.enabled, text.enabled),
      fontId: typeof numbering.fontId === "string" && isPostFontId(numbering.fontId) ? numbering.fontId : DEFAULT_FONT_ID,
      bold: bool(numbering.bold, text.bold),
      size: number(numbering.size, 3, 20, text.size),
      color: color(numbering.color, text.color),
      background: numbering.background === null ? null : color(numbering.background, "") || text.background,
      outlineColor: color(numbering.outlineColor, text.outlineColor),
      outlineWidth: number(numbering.outlineWidth, 0, 30, text.outlineWidth),
      opacity: number(numbering.opacity, 0.1, 1, text.opacity),
      position: typeof numbering.position === "string" && Object.hasOwn(partLabelPositions, numbering.position)
        ? numbering.position as PartNumbering["position"] : text.position,
      marginX: number(numbering.marginX, 0, 40, text.marginX),
      marginY: number(numbering.marginY, 0, 40, text.marginY),
    },
    logo: {
      placement: typeof logo.placement === "string" && Object.hasOwn(watermarkPositions, logo.placement)
        ? logo.placement as WatermarkPosition
        : "alignX" in placement ? {
          alignX: number(placement.alignX, 0, 1, 1),
          alignY: number(placement.alignY, 0, 1, 1),
          scale: number(placement.scale, MIN_WATERMARK_SCALE, 1, 0.2),
        } : defaults.logo.placement,
      opacity: number(logo.opacity, 0.1, 1, defaults.logo.opacity),
      visible: bool(logo.visible, defaults.logo.visible),
    },
  };
}
