import "server-only";
import { logPublicationEvent } from "@/lib/instagram/backend/publication-log";
import { tiktokAppAudited } from "@/lib/tiktok/backend/tiktok-config";
import { tiktokEnabledForUser } from "@/lib/tiktok/backend/tiktok-access";
import { getTikTokAccountForUser } from "@/lib/tiktok/backend/tiktok-account-repository";
import { TikTokAccountUnavailableError, getCreatorInfoForAccount } from "@/lib/tiktok/backend/tiktok-oauth-service";
import { classifyTikTokError } from "@/lib/tiktok/backend/tiktok-errors";
import { confirmTikTokDestination, setTikTokDestination, type TikTokDestinationInput } from "@/lib/tiktok/backend/tiktok-destination-repository";
import {
  TIKTOK_CAPTION_MAX_LENGTH,
  availableTikTokModes,
  parseTikTokSettings,
  validateTikTokSettings,
  type TikTokPostSettings,
} from "@/lib/tiktok/tiktok-rules";

/**
 * Regras do destino TikTok de uma publicação: leitura do corpo
 * (`destinations.tiktok`), validação de posse da conta, das configurações
 * e do CONSENTIMENTO explícito, e gravação do destino.
 */

export class TikTokDestinationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TikTokDestinationError";
  }
}

export interface TikTokDestinationRequest {
  accountId: string;
  caption: string | null;
  settings: TikTokPostSettings;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Lê `destinations.tiktok`:
 *   ausente   → não mexe no TikTok (telas antigas continuam iguais);
 *   null      → sem TikTok (remove o destino ainda não enviado);
 *   objeto    → { accountId, caption?, settings, consent: true }.
 */
export function readTikTokDestination(raw: unknown): { value: TikTokDestinationRequest | null | undefined } | { error: string } {
  if (raw === undefined) return { value: undefined };
  if (raw === null) return { value: null };
  if (typeof raw !== "object" || Array.isArray(raw)) return { error: "destinations.tiktok inválido." };
  const { accountId, caption, settings, consent } = raw as Record<string, unknown>;
  if (typeof accountId !== "string" || !UUID.test(accountId)) return { error: "Escolha a conta do TikTok." };
  if (caption !== undefined && caption !== null && typeof caption !== "string") return { error: "A legenda do TikTok precisa ser um texto." };
  if (typeof caption === "string" && caption.length > TIKTOK_CAPTION_MAX_LENGTH) {
    return { error: `A legenda do TikTok pode ter no máximo ${TIKTOK_CAPTION_MAX_LENGTH} caracteres.` };
  }
  const parsed = parseTikTokSettings(settings);
  if (!parsed) return { error: "Configurações do TikTok inválidas." };
  const problem = validateTikTokSettings(parsed);
  if (problem) return { error: problem };
  if (consent !== true) return { error: "Confirme que você autoriza a publicação deste vídeo no TikTok." };
  return { value: { accountId, caption: typeof caption === "string" && caption.trim() ? caption : null, settings: parsed } };
}

/** Valida tudo no servidor (conta, modalidade, creator_info) e devolve o que gravar. Não grava nada. */
export async function resolveTikTokDestination(
  userId: string,
  request: TikTokDestinationRequest,
  context: { postType: string; hasVideo: boolean; mainCaption: string },
): Promise<TikTokDestinationInput> {
  if (!(await tiktokEnabledForUser(userId))) throw new TikTokDestinationError("A publicação no TikTok ainda não está habilitada neste ambiente.");
  if (context.postType !== "reels" || !context.hasVideo) {
    throw new TikTokDestinationError("O TikTok recebe somente vídeos. Use a tela de Reels para publicar no TikTok.");
  }
  const caption = request.caption ?? context.mainCaption;
  if (caption.length > TIKTOK_CAPTION_MAX_LENGTH) {
    throw new TikTokDestinationError(`A legenda passa de ${TIKTOK_CAPTION_MAX_LENGTH} caracteres, o limite do TikTok. Escreva uma legenda própria para o TikTok.`);
  }
  const account = await getTikTokAccountForUser(request.accountId, userId);
  if (!account) throw new TikTokDestinationError("A conta do TikTok escolhida não foi encontrada.");
  if (!account.hasToken || account.status !== "connected") {
    throw new TikTokDestinationError("A conta do TikTok precisa ser reconectada antes de publicar.");
  }
  if (!availableTikTokModes(account.scopes).includes(request.settings.mode)) {
    throw new TikTokDestinationError(
      request.settings.mode === "direct"
        ? "Esta conta não autorizou a publicação direta no TikTok. Use \"Enviar para finalizar no app\" ou reconecte a conta."
        : "Esta conta não autorizou o envio de vídeos ao TikTok. Reconecte a conta.",
    );
  }
  if (request.settings.mode === "direct" && !tiktokAppAudited() && request.settings.privacyLevel !== "SELF_ONLY") {
    throw new TikTokDestinationError(
      "Enquanto o Alilu não for aprovado na auditoria do TikTok, as publicações diretas só podem ser privadas (Somente eu).",
    );
  }
  if (request.settings.mode === "direct") {
    try {
      const creator = await getCreatorInfoForAccount(account.id, userId);
      const problem = validateTikTokSettings(request.settings, creator);
      if (problem) throw new TikTokDestinationError(problem);
    } catch (error) {
      if (error instanceof TikTokDestinationError) throw error;
      if (error instanceof TikTokAccountUnavailableError) throw new TikTokDestinationError(error.message);
      throw new TikTokDestinationError(classifyTikTokError(error).message);
    }
  }
  return {
    tiktokAccountRef: account.id,
    openId: account.openId,
    accountName: account.username ? `@${account.username}` : account.displayName ?? "TikTok",
    settings: request.settings,
    captionOverride: request.caption,
  };
}

/** Grava (ou remove, com null) o destino TikTok já validado. */
export async function applyTikTokDestination(postId: string, userId: string, input: TikTokDestinationInput | null): Promise<void> {
  await setTikTokDestination(postId, userId, input, "manual");
  logPublicationEvent({ event: "tiktok.destination.selected", platform: "tiktok", publicationId: postId, selectionSource: "manual", claimed: input ? 1 : 0 });
}

/** "Revisar e confirmar" de um destino que aguarda a pessoa. */
export async function confirmTikTokDestinationSettings(
  destinationId: string,
  userId: string,
  request: TikTokDestinationRequest,
  context: { postType: string; hasVideo: boolean; mainCaption: string; releaseNow: boolean },
): Promise<void> {
  const resolved = await resolveTikTokDestination(userId, request, context);
  const ok = await confirmTikTokDestination(destinationId, userId, {
    settings: resolved.settings,
    captionOverride: resolved.captionOverride,
    releaseNow: context.releaseNow,
  });
  if (!ok) throw new TikTokDestinationError("Esta publicação no TikTok não pode mais ser alterada.");
}
