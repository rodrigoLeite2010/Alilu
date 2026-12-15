import "server-only";
import { TikTokApiError } from "@/lib/tiktok/backend/tiktok-api-client";

/**
 * Classificação dos erros do TikTok em mensagens em português, motivo
 * (gravado em last_error_reason) e tipo (temporário x permanente).
 * Nada aqui expõe token ou resposta crua do TikTok.
 */

export type TikTokErrorReason =
  | "token"
  | "permission"
  | "account_disconnected"
  | "app_not_audited"
  | "daily_limit"
  | "rate_limit"
  | "media"
  | "domain_unverified"
  | "transfer"
  | "processing"
  | "privacy"
  | "banned"
  | "spam"
  | "transient"
  | "unknown_result"
  | "validation"
  | "disabled"
  | "other";

export interface ClassifiedTikTokError {
  kind: "transient" | "permanent" | "needs_user";
  reason: TikTokErrorReason;
  message: string;
  code: string | null;
}

export class TikTokPublishValidationError extends Error {
  constructor(message: string, readonly reason: TikTokErrorReason, readonly kind: ClassifiedTikTokError["kind"] = "permanent") {
    super(message);
    this.name = "TikTokPublishValidationError";
  }
}

export const RECONNECT_TIKTOK_MESSAGE = "Sua conexão com o TikTok precisa ser renovada. Reconecte a conta para publicar.";

const BY_CODE: Record<string, Omit<ClassifiedTikTokError, "code">> = {
  access_token_invalid: { kind: "permanent", reason: "token", message: RECONNECT_TIKTOK_MESSAGE },
  invalid_grant: { kind: "permanent", reason: "token", message: RECONNECT_TIKTOK_MESSAGE },
  scope_not_authorized: {
    kind: "permanent",
    reason: "permission",
    message: "A conta do TikTok não autorizou a permissão de publicação. Reconecte e aprove todas as permissões.",
  },
  scope_permission_missed: {
    kind: "permanent",
    reason: "permission",
    message: "A conta do TikTok não autorizou a permissão de publicação. Reconecte e aprove todas as permissões.",
  },
  unaudited_client_can_only_post_to_private_accounts: {
    kind: "permanent",
    reason: "app_not_audited",
    message:
      "O aplicativo Alilu ainda não foi aprovado na auditoria do TikTok. Até lá, só é possível publicar em contas TikTok privadas e com visibilidade \"Somente eu\".",
  },
  spam_risk_too_many_posts: {
    kind: "transient",
    reason: "daily_limit",
    message: "Esta conta atingiu o limite diário de publicações do TikTok. Uma nova tentativa será feita mais tarde.",
  },
  reached_active_user_cap: {
    kind: "transient",
    reason: "daily_limit",
    message: "O limite diário de contas publicando pelo Alilu no TikTok foi atingido. Uma nova tentativa será feita mais tarde.",
  },
  spam_risk_user_banned_from_posting: {
    kind: "permanent",
    reason: "banned",
    message: "O TikTok bloqueou temporariamente as publicações desta conta. Verifique as notificações no app do TikTok.",
  },
  rate_limit_exceeded: { kind: "transient", reason: "rate_limit", message: "Muitas requisições ao TikTok em pouco tempo. Uma nova tentativa será feita em instantes." },
  url_ownership_unverified: {
    kind: "permanent",
    reason: "domain_unverified",
    message:
      "O endereço do vídeo não está verificado no TikTok Developers. Verifique o domínio/prefixo ou remova-o de TIKTOK_PULL_FROM_URL_PREFIXES para enviar o arquivo diretamente.",
  },
  privacy_level_option_mismatch: {
    kind: "needs_user",
    reason: "privacy",
    message: "A opção de privacidade escolhida não está mais disponível nesta conta do TikTok. Revise e confirme as configurações.",
  },
  invalid_param: { kind: "permanent", reason: "validation", message: "O TikTok recusou as configurações desta publicação. Revise o vídeo e as opções escolhidas." },
  upload_url_expired: { kind: "transient", reason: "transfer", message: "O link de envio ao TikTok expirou. O envio será reiniciado." },
};

/** fail_reason do status/fetch → mensagem. */
const FAIL_REASONS: Record<string, Omit<ClassifiedTikTokError, "code">> = {
  file_format_check_failed: { kind: "permanent", reason: "media", message: "O TikTok não aceitou o formato do arquivo. Use MP4 com vídeo H.264 e áudio AAC." },
  duration_check_failed: { kind: "permanent", reason: "media", message: "A duração do vídeo não é aceita por esta conta do TikTok." },
  frame_rate_check_failed: { kind: "permanent", reason: "media", message: "A taxa de quadros do vídeo não é aceita pelo TikTok (use de 23 a 60 fps)." },
  picture_size_check_failed: { kind: "permanent", reason: "media", message: "A resolução do vídeo não é aceita pelo TikTok (lados entre 360 e 4096 px)." },
  internal: { kind: "transient", reason: "processing", message: "O TikTok teve uma falha interna ao processar o vídeo. Uma nova tentativa será feita." },
  video_pull_failed: { kind: "transient", reason: "transfer", message: "O TikTok não conseguiu baixar o vídeo. Uma nova tentativa será feita." },
  photo_pull_failed: { kind: "transient", reason: "transfer", message: "O TikTok não conseguiu baixar a mídia. Uma nova tentativa será feita." },
  publish_cancelled: { kind: "permanent", reason: "processing", message: "A publicação foi cancelada no TikTok." },
  auth_removed: { kind: "permanent", reason: "token", message: "A autorização do Alilu foi removida no TikTok. Reconecte a conta." },
  spam_risk_too_many_posts: FAILS_DAILY(),
  spam_risk_user_banned_from_posting: {
    kind: "permanent",
    reason: "banned",
    message: "O TikTok bloqueou temporariamente as publicações desta conta.",
  },
  spam_risk_text: { kind: "permanent", reason: "spam", message: "O TikTok recusou a legenda (possível spam). Revise o texto e as hashtags." },
  spam_risk: { kind: "permanent", reason: "spam", message: "O TikTok recusou esta publicação por risco de spam." },
};

function FAILS_DAILY(): Omit<ClassifiedTikTokError, "code"> {
  return { kind: "permanent", reason: "daily_limit", message: "Esta conta atingiu o limite diário de publicações do TikTok. Tente novamente amanhã." };
}

export function classifyTikTokFailReason(failReason: string | null): ClassifiedTikTokError {
  const known = failReason ? FAIL_REASONS[failReason] : undefined;
  if (known) return { ...known, code: failReason };
  return { kind: "permanent", reason: "processing", message: "O TikTok não concluiu o processamento do vídeo.", code: failReason };
}

export function classifyTikTokError(error: unknown): ClassifiedTikTokError {
  if (error instanceof TikTokPublishValidationError) return { kind: error.kind, reason: error.reason, message: error.message, code: null };
  if (error instanceof TikTokApiError) {
    const known = BY_CODE[error.code];
    if (known) return { ...known, code: error.code };
    if (error.unknownOutcome) {
      return {
        kind: "permanent",
        reason: "unknown_result",
        message: "Não foi possível confirmar se o TikTok recebeu a publicação. Confira o app do TikTok antes de tentar novamente.",
        code: error.code,
      };
    }
    if (error.code === "network" || (error.httpStatus !== null && error.httpStatus >= 500) || error.code.startsWith("http_5")) {
      return { kind: "transient", reason: "transient", message: "O TikTok está instável no momento. Uma nova tentativa será feita automaticamente.", code: error.code };
    }
    if (error.httpStatus === 401) return { kind: "permanent", reason: "token", message: RECONNECT_TIKTOK_MESSAGE, code: error.code };
    if (error.httpStatus === 429) return { ...BY_CODE.rate_limit_exceeded, code: error.code };
    return { kind: "permanent", reason: "other", message: "O TikTok recusou a publicação. Revise as configurações e tente novamente.", code: error.code };
  }
  return { kind: "transient", reason: "transient", message: "Falha inesperada ao enviar ao TikTok. Uma nova tentativa será feita.", code: null };
}

/** Erros que exigem reconectar a conta (a conta é marcada como "Precisa reconectar"). */
export function needsTikTokReconnect(reason: string | null | undefined): boolean {
  return reason === "token" || reason === "permission" || reason === "account_disconnected";
}
