/**
 * Regras PURAS da integração com o TikTok (sem "server-only": usadas nas
 * telas e no servidor). Fonte: documentação oficial da Content Posting API
 * consultada em 15/12/2026:
 *   - Direct Post:   /docs/en/content-posting-api-reference-direct-post
 *   - Upload (inbox): /docs/en/content-posting-api-get-started-upload-content
 *   - Media transfer: /docs/en/content-posting-api-media-transfer-guide
 *   - UX obrigatória: /docs/en/content-sharing-guidelines
 */

/** Escopos pedidos no Login Kit — só os usados pelas funcionalidades implementadas. */
export const TIKTOK_SCOPES = ["user.info.basic", "video.publish", "video.upload"] as const;
export type TikTokScope = (typeof TIKTOK_SCOPES)[number];

export const TIKTOK_PRIVACY_LEVELS = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"] as const;
export type TikTokPrivacyLevel = (typeof TIKTOK_PRIVACY_LEVELS)[number];

export const TIKTOK_PRIVACY_LABEL: Record<TikTokPrivacyLevel, string> = {
  PUBLIC_TO_EVERYONE: "Todos (público)",
  MUTUAL_FOLLOW_FRIENDS: "Amigos (seguidores mútuos)",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Somente eu (privado)",
};

/** Legenda ("title" na API): até 2.200 caracteres UTF-16. */
export const TIKTOK_CAPTION_MAX_LENGTH = 2200;

/** Limites de vídeo (Media Transfer Guide). */
export const TIKTOK_VIDEO_RULES = {
  minDimension: 360,
  maxDimension: 4096,
  minFps: 23,
  maxFps: 60,
  maxBytes: 4 * 1024 * 1024 * 1024,
  /** Todo criador pode postar até 3 min; o limite real vem do creator_info. */
  defaultMaxDurationSeconds: 180,
  /** O Alilu exige ao menos 3 s (mesma regra dos Reels). */
  minDurationSeconds: 3,
  codecs: ["h264", "hevc", "h265", "vp8", "vp9"],
} as const;

/** Envio em partes (FILE_UPLOAD): 5–64 MB por parte; a última pode ter até 128 MB. */
export const TIKTOK_CHUNK = {
  minBytes: 5 * 1024 * 1024,
  maxBytes: 64 * 1024 * 1024,
  preferredBytes: 10 * 1024 * 1024,
  maxChunks: 1000,
} as const;

export type TikTokPostMode = "direct" | "inbox";

export const TIKTOK_MODE_LABEL: Record<TikTokPostMode, string> = {
  direct: "Publicar direto no TikTok",
  inbox: "Enviar para finalizar no app do TikTok",
};

/**
 * Configurações escolhidas e consentidas pela pessoa para UM destino
 * TikTok (social_publication_destinations.platform_settings).
 */
export interface TikTokPostSettings {
  mode: TikTokPostMode;
  /** Obrigatório no modo direto; nunca pré-selecionado pelo Alilu. */
  privacyLevel: TikTokPrivacyLevel | null;
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  /** "Divulgação de conteúdo comercial" ligada. */
  commercialContent: boolean;
  /** Promove o próprio negócio/marca ("Your brand" → rótulo "Conteúdo promocional"). */
  brandOrganic: boolean;
  /** Parceria paga com terceiro ("Branded content" → rótulo "Parceria paga"). */
  brandedContent: boolean;
  /** Rotular como conteúdo gerado por IA. */
  isAigc: boolean;
}

export const EMPTY_TIKTOK_SETTINGS: TikTokPostSettings = {
  mode: "direct",
  privacyLevel: null,
  allowComment: false,
  allowDuet: false,
  allowStitch: false,
  commercialContent: false,
  brandOrganic: false,
  brandedContent: false,
  isAigc: false,
};

/** Informações do criador (creator_info/query) usadas na tela e na revalidação. */
export interface TikTokCreatorInfo {
  username: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  privacyLevelOptions: TikTokPrivacyLevel[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoPostDurationSec: number | null;
}

/**
 * Valida as configurações de publicação. Devolve a mensagem (pt-BR) do
 * primeiro problema ou null. `creator` ausente = valida só a forma.
 */
export function validateTikTokSettings(settings: TikTokPostSettings, creator?: TikTokCreatorInfo | null): string | null {
  if (settings.mode !== "direct" && settings.mode !== "inbox") return "Escolha como enviar o vídeo ao TikTok.";
  if (settings.commercialContent && !settings.brandOrganic && !settings.brandedContent) {
    return "Indique se o conteúdo promove você, um terceiro ou os dois (divulgação de conteúdo comercial).";
  }
  if (settings.mode === "inbox") return null;
  if (!settings.privacyLevel) return "Escolha quem pode ver o vídeo no TikTok.";
  if (!TIKTOK_PRIVACY_LEVELS.includes(settings.privacyLevel)) return "Opção de privacidade do TikTok inválida.";
  if (settings.commercialContent && settings.brandedContent && settings.privacyLevel === "SELF_ONLY") {
    return "Conteúdo de parceria paga não pode ser publicado como privado (Somente eu).";
  }
  if (creator) {
    if (!creator.privacyLevelOptions.includes(settings.privacyLevel)) {
      return "A opção de privacidade escolhida não está disponível para esta conta do TikTok. Escolha outra.";
    }
  }
  return null;
}

/** Corpo `post_info` da Direct Post API a partir das configurações (respeitando o que a conta desativou). */
export function buildTikTokPostInfo(settings: TikTokPostSettings, caption: string, creator: TikTokCreatorInfo) {
  return {
    title: caption,
    privacy_level: settings.privacyLevel as TikTokPrivacyLevel,
    // Interações só ficam ligadas se a pessoa ligou E a conta permite.
    disable_comment: !settings.allowComment || creator.commentDisabled,
    disable_duet: !settings.allowDuet || creator.duetDisabled,
    disable_stitch: !settings.allowStitch || creator.stitchDisabled,
    brand_content_toggle: settings.commercialContent && settings.brandedContent,
    brand_organic_toggle: settings.commercialContent && settings.brandOrganic,
    is_aigc: settings.isAigc,
  };
}

/** Rótulo que o TikTok aplicará (texto exigido pelas diretrizes). */
export function tiktokCommercialLabelNotice(settings: Pick<TikTokPostSettings, "commercialContent" | "brandOrganic" | "brandedContent">): string | null {
  if (!settings.commercialContent) return null;
  if (settings.brandedContent) return "Seu vídeo será rotulado como \"Parceria paga\".";
  if (settings.brandOrganic) return "Seu vídeo será rotulado como \"Conteúdo promocional\".";
  return null;
}

export const TIKTOK_MUSIC_USAGE_URL = "https://www.tiktok.com/legal/page/global/music-usage-confirmation/en";
export const TIKTOK_BRANDED_CONTENT_URL = "https://www.tiktok.com/legal/page/global/bc-policy/en";

/** Declaração exibida antes de publicar (diretrizes de compartilhamento do TikTok). */
export function tiktokDeclaration(settings: Pick<TikTokPostSettings, "commercialContent" | "brandedContent">): {
  text: string;
  links: Array<{ label: string; href: string }>;
} {
  if (settings.commercialContent && settings.brandedContent) {
    return {
      text: "Ao publicar, você concorda com a Política de Conteúdo de Marca e a Confirmação de Uso de Música do TikTok.",
      links: [
        { label: "Política de Conteúdo de Marca", href: TIKTOK_BRANDED_CONTENT_URL },
        { label: "Confirmação de Uso de Música", href: TIKTOK_MUSIC_USAGE_URL },
      ],
    };
  }
  return {
    text: "Ao publicar, você concorda com a Confirmação de Uso de Música do TikTok.",
    links: [{ label: "Confirmação de Uso de Música", href: TIKTOK_MUSIC_USAGE_URL }],
  };
}

export interface TikTokVideoProbe {
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  videoCodec: string | null;
  fps: number | null;
  hasVideo: boolean;
  sizeBytes: number | null;
}

/**
 * Compatibilidade do vídeo com o TikTok. Devolve a mensagem (pt-BR) do
 * primeiro problema ou null. Campos desconhecidos (null) não reprovam —
 * o TikTok valida de novo no processamento.
 */
export function validateTikTokVideoSpecs(probe: Partial<TikTokVideoProbe>, maxDurationSeconds?: number | null): string | null {
  const rules = TIKTOK_VIDEO_RULES;
  if (probe.hasVideo === false) return "O arquivo não tem trilha de vídeo.";
  if (probe.videoCodec && !(rules.codecs as readonly string[]).includes(probe.videoCodec)) {
    return `O TikTok não aceita vídeos em ${probe.videoCodec.toUpperCase()}. Exporte em MP4 (H.264).`;
  }
  const { width, height } = probe;
  if (width && height) {
    if (Math.min(width, height) < rules.minDimension || Math.max(width, height) > rules.maxDimension) {
      return `Resolução ${width}×${height} fora do aceito pelo TikTok (lados entre ${rules.minDimension} e ${rules.maxDimension} px).`;
    }
  }
  if (probe.fps && (probe.fps < rules.minFps - 0.5 || probe.fps > rules.maxFps + 0.5)) {
    return `O vídeo tem ${Math.round(probe.fps)} fps; o TikTok aceita de ${rules.minFps} a ${rules.maxFps} fps.`;
  }
  if (probe.sizeBytes && probe.sizeBytes > rules.maxBytes) return "O vídeo passa de 4 GB, o limite do TikTok.";
  if (probe.durationSeconds !== null && probe.durationSeconds !== undefined) {
    if (probe.durationSeconds < rules.minDurationSeconds) return "O vídeo precisa ter pelo menos 3 segundos.";
    const max = maxDurationSeconds ?? null;
    if (max && probe.durationSeconds > max + 0.5) {
      return `Esta conta do TikTok aceita vídeos de até ${formatSeconds(max)}; o vídeo tem ${formatSeconds(probe.durationSeconds)}.`;
    }
  }
  return null;
}

/** Avisos (não bloqueiam): recomendações para vídeos curtos. */
export function tiktokVideoRecommendations(probe: Partial<TikTokVideoProbe>): string[] {
  const notes: string[] = [];
  if (probe.videoCodec && probe.videoCodec !== "h264") notes.push("Recomendado: codec H.264.");
  if (probe.width && probe.height) {
    const ratio = probe.width / probe.height;
    if (Math.abs(ratio - 9 / 16) > 0.02) notes.push("Recomendado: vídeo vertical 9:16.");
    else if (probe.width < 1080) notes.push("Recomendado: resolução 1080 × 1920.");
  }
  return notes;
}

export function formatSeconds(value: number): string {
  const total = Math.round(value);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds} s`;
  return seconds ? `${minutes} min ${seconds} s` : `${minutes} min`;
}

/** Plano de envio em partes, conforme o Media Transfer Guide. */
export function planTikTokChunks(videoSize: number): { chunkSize: number; totalChunkCount: number } {
  if (!Number.isFinite(videoSize) || videoSize <= 0) throw new Error("Tamanho de vídeo inválido.");
  // Partes de 10 MB (cabem com folga numa execução serverless e o progresso
  // fica salvo a cada parte). Abaixo de 10 MB, o arquivo vai inteiro.
  if (videoSize < TIKTOK_CHUNK.preferredBytes) return { chunkSize: videoSize, totalChunkCount: 1 };
  const chunkSize = TIKTOK_CHUNK.preferredBytes;
  // Arredonda para baixo: a última parte absorve o resto (até 128 MB).
  const totalChunkCount = Math.min(Math.floor(videoSize / chunkSize), TIKTOK_CHUNK.maxChunks);
  return { chunkSize, totalChunkCount };
}

/** Intervalo de bytes [start, end] (inclusivo) da parte `index` (0-based). */
export function tiktokChunkRange(index: number, plan: { chunkSize: number; totalChunkCount: number }, videoSize: number): { start: number; end: number } {
  const start = index * plan.chunkSize;
  const end = index === plan.totalChunkCount - 1 ? videoSize - 1 : start + plan.chunkSize - 1;
  return { start, end };
}

/** Lê e valida `platform_settings` vindo do banco ou do corpo da requisição. */
export function parseTikTokSettings(raw: unknown): TikTokPostSettings | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const mode = value.mode === "inbox" ? "inbox" : value.mode === "direct" ? "direct" : null;
  if (!mode) return null;
  const privacy = typeof value.privacyLevel === "string" && (TIKTOK_PRIVACY_LEVELS as readonly string[]).includes(value.privacyLevel)
    ? (value.privacyLevel as TikTokPrivacyLevel)
    : null;
  if (value.privacyLevel !== undefined && value.privacyLevel !== null && !privacy) return null;
  const bool = (key: string) => value[key] === true;
  return {
    mode,
    privacyLevel: privacy,
    allowComment: bool("allowComment"),
    allowDuet: bool("allowDuet"),
    allowStitch: bool("allowStitch"),
    commercialContent: bool("commercialContent"),
    brandOrganic: bool("commercialContent") && bool("brandOrganic"),
    brandedContent: bool("commercialContent") && bool("brandedContent"),
    isAigc: bool("isAigc"),
  };
}

/** Modalidades disponíveis conforme os escopos CONCEDIDOS. */
export function availableTikTokModes(scopes: string[]): TikTokPostMode[] {
  const modes: TikTokPostMode[] = [];
  if (scopes.includes("video.publish")) modes.push("direct");
  if (scopes.includes("video.upload")) modes.push("inbox");
  return modes;
}

export function parseScopes(raw: string | null | undefined): string[] {
  return (raw ?? "")
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}
