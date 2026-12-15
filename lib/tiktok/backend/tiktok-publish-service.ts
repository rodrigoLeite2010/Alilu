import "server-only";
import { randomUUID } from "node:crypto";
import { decryptSecret, encryptSecret } from "@/lib/instagram/backend/encryption";
import { computeNextRetryAt } from "@/lib/instagram/backend/publish-errors";
import { logPublicationEvent } from "@/lib/instagram/backend/publication-log";
import {
  claimDestinationForManualPublish,
  clearDestinationRequestStarted,
  getDestinationStatus,
  listDestinationsForPost,
  markDestinationFailed,
  markDestinationPublished,
  markDestinationRequestStarted,
  recordDestinationAttempt,
  releaseDestinationForResume,
  scheduleDestinationRetry,
  syncFacebookOnlyParentStatus,
  type ClaimedDestination,
} from "@/lib/facebook/backend/social-destination-repository";
import {
  TikTokApiError,
  fetchTikTokPublishStatus,
  initTikTokDirectPost,
  initTikTokInboxUpload,
  queryTikTokCreatorInfo,
  uploadTikTokChunk,
  type TikTokSourceInfo,
} from "@/lib/tiktok/backend/tiktok-api-client";
import { shouldPullFromUrl, tiktokEnabled, tiktokPullFromUrlPrefixes } from "@/lib/tiktok/backend/tiktok-config";
import {
  TikTokPublishValidationError,
  classifyTikTokError,
  classifyTikTokFailReason,
  needsTikTokReconnect,
  type ClassifiedTikTokError,
} from "@/lib/tiktok/backend/tiktok-errors";
import { inspectTikTokVideo, readBlobRange } from "@/lib/tiktok/backend/tiktok-media";
import { TikTokAccountUnavailableError, getValidTikTokAccessToken } from "@/lib/tiktok/backend/tiktok-oauth-service";
import { setTikTokAccountStatus } from "@/lib/tiktok/backend/tiktok-account-repository";
import {
  getTikTokDestinationForPublish,
  markTikTokDestinationStatus,
  saveTikTokProgress,
  type TikTokDestinationForPublish,
  type TikTokTransferState,
} from "@/lib/tiktok/backend/tiktok-destination-repository";
import {
  buildTikTokPostInfo,
  planTikTokChunks,
  tiktokChunkRange,
  validateTikTokSettings,
  type TikTokCreatorInfo,
} from "@/lib/tiktok/tiktok-rules";

/**
 * CAMADA ÚNICA DE PUBLICAÇÃO NO TIKTOK — `publishTikTokDestination`.
 * "Publicar agora", "Tentar novamente" e o agendador passam por aqui.
 *
 * Garantias (as mesmas do Facebook, facebook-publish-service.ts):
 *  1. Claim atômico do destino antes de qualquer chamada ao TikTok; toda
 *     escrita exige o lock. Nada aqui toca o Instagram nem o Facebook.
 *  2. CONSENTIMENTO: só publica com configurações escolhidas e consentidas
 *     pela pessoa (platform_settings + consent_recorded_at). Na hora de
 *     executar (inclusive agendado), o creator_info é consultado de novo;
 *     se a privacidade escolhida não existir mais, o destino vai para
 *     "Aguardando confirmação do usuário" — nunca escolhemos outra opção.
 *  3. Nunca declara "Publicado" só porque a inicialização respondeu ok:
 *     só com PUBLISH_COMPLETE no status/fetch.
 *  4. Idempotência: a inicialização é marcada ANTES de sair
 *     (request_started_at) e o publish_id é salvo logo depois. Resultado
 *     desconhecido → "Precisa de verificação" (nunca reenvia sozinho).
 *     Com publish_id salvo, toda retomada só consulta o status (e continua
 *     o envio das partes, se faltar), nunca inicia outra publicação.
 *  5. Sem espera longa: envio em partes com orçamento de tempo; o status é
 *     consultado uma vez por execução e o agendador retoma em ~60 s.
 */

export type TikTokPublishOutcome = "PUBLISHED" | "PROCESSING" | "RETRY_SCHEDULED" | "SENT_TO_INBOX" | "AWAITING_USER";
export type TikTokPublishTrigger = "manual" | "retry" | "scheduler";

export class TikTokPublishError extends Error {
  constructor(message: string, readonly reason: string) {
    super(message);
    this.name = "TikTokPublishError";
  }
}

export const TIKTOK_LOCK_TTL_SECONDS = 5 * 60;
const RESUME_DELAY_MS = 60_000;
const MAX_PROCESSING_MS = 2 * 60 * 60 * 1000;
/** O upload_url vale 1 h; depois disso o envio recomeça com nova inicialização. */
const UPLOAD_URL_TTL_MS = 55 * 60_000;
const DAILY_LIMIT_RETRY_MS = 60 * 60_000;
const DEFAULT_DEADLINE_MS = 40_000;
const CHUNK_MIN_TIME_MS = 8_000;
const INBOX_MAX_DURATION_SECONDS = 600;

type StepResult =
  | { status: "PUBLISHED"; externalId: string; url: string | null }
  | { status: "SENT_TO_INBOX" }
  | { status: "PROCESSING" };

interface Ctx {
  dest: TikTokDestinationForPublish;
  token: string;
  scopes: string[];
  lockToken: string;
  trigger: TikTokPublishTrigger;
  now: () => Date;
  deadline: number;
  apiCalled: boolean;
  initInFlight: boolean;
}

function profileUrl(username: string | null): string | null {
  return username ? `https://www.tiktok.com/@${encodeURIComponent(username)}` : null;
}

/** Envia as partes que faltam (FILE_UPLOAD), salvando o progresso a cada parte. */
async function uploadRemainingChunks(ctx: Ctx, transfer: TikTokTransferState): Promise<"done" | "partial"> {
  const video = ctx.dest.video;
  if (!video || !transfer.uploadUrlEncrypted || !transfer.chunkSize || !transfer.totalChunkCount || !transfer.videoSize) {
    throw new TikTokPublishValidationError("O envio ao TikTok foi interrompido. Tente novamente.", "transfer", "transient");
  }
  const issuedAt = transfer.uploadUrlIssuedAt ? new Date(transfer.uploadUrlIssuedAt).getTime() : 0;
  if (ctx.now().getTime() - issuedAt > UPLOAD_URL_TTL_MS) {
    throw new TikTokApiError("O link de envio do TikTok expirou.", "upload_url_expired", 403);
  }
  const uploadUrl = decryptSecret(transfer.uploadUrlEncrypted);
  const plan = { chunkSize: transfer.chunkSize, totalChunkCount: transfer.totalChunkCount };
  let next = transfer.nextChunk ?? 0;
  while (next < plan.totalChunkCount) {
    // Só começa uma parte com folga para terminá-la dentro desta execução.
    if (Date.now() + CHUNK_MIN_TIME_MS > ctx.deadline) return "partial";
    const { start, end } = tiktokChunkRange(next, plan, transfer.videoSize);
    const body = await readBlobRange(video.storageUrl, start, end);
    ctx.apiCalled = true;
    await uploadTikTokChunk({ uploadUrl, body, start, end, total: transfer.videoSize, contentType: transfer.contentType ?? "video/mp4" });
    next += 1;
    transfer.nextChunk = next;
    await saveTikTokProgress(ctx.dest.id, ctx.lockToken, { phase: next < plan.totalChunkCount ? "uploading" : "uploaded", transferState: transfer });
  }
  return "done";
}

async function checkStatus(ctx: Ctx, publishId: string): Promise<StepResult> {
  ctx.apiCalled = true;
  const result = await fetchTikTokPublishStatus(ctx.token, publishId);
  if (result.status === "PUBLISH_COMPLETE") {
    const postId = result.publicPostIds[0] ?? null;
    const username = ctx.dest.accountUsername;
    // Sem id público (ex.: privado "Somente eu" ou ainda em moderação): não inventamos link público.
    const url = postId && username ? `https://www.tiktok.com/@${encodeURIComponent(username)}/video/${postId}` : profileUrl(username);
    return { status: "PUBLISHED", externalId: postId ?? publishId, url };
  }
  if (result.status === "SEND_TO_USER_INBOX") return { status: "SENT_TO_INBOX" };
  if (result.status === "FAILED") {
    const classified = classifyTikTokFailReason(result.failReason);
    throw new TikTokStatusFailure(classified);
  }
  return { status: "PROCESSING" };
}

/** O TikTok CONFIRMOU a falha do publish_id: uma nova inicialização é segura. */
class TikTokStatusFailure extends Error {
  constructor(readonly classified: ClassifiedTikTokError) {
    super(classified.message);
    this.name = "TikTokStatusFailure";
  }
}

async function startNewPublish(ctx: Ctx): Promise<StepResult> {
  const { dest } = ctx;
  const settings = dest.settings;
  if (!settings) throw new TikTokPublishValidationError("Faltam as configurações de publicação do TikTok.", "privacy", "needs_user");
  if (dest.postType !== "reels" || !dest.video || dest.hasNonVideoItems || dest.itemsCount !== 1) {
    throw new TikTokPublishValidationError("O TikTok recebe somente publicações de vídeo (Reels) pelo Alilu.", "validation");
  }
  const needScope = settings.mode === "direct" ? "video.publish" : "video.upload";
  if (!ctx.scopes.includes(needScope)) {
    throw new TikTokPublishValidationError(
      settings.mode === "direct"
        ? "A conta do TikTok não autorizou a publicação direta (video.publish). Reconecte a conta ou use \"Enviar para finalizar no app\"."
        : "A conta do TikTok não autorizou o envio de vídeos (video.upload). Reconecte a conta.",
      "permission",
    );
  }

  // Direct Post: creator_info SEMPRE consultado na hora (regras do TikTok).
  let creator: TikTokCreatorInfo | null = null;
  if (settings.mode === "direct") {
    ctx.apiCalled = true;
    creator = await queryTikTokCreatorInfo(ctx.token);
    const problem = validateTikTokSettings(settings, creator);
    if (problem) throw new TikTokPublishValidationError(problem, "privacy", "needs_user");
  }

  const facts = await inspectTikTokVideo(dest.video, settings.mode === "direct" ? creator?.maxVideoPostDurationSec ?? null : INBOX_MAX_DURATION_SECONDS);
  const pull = shouldPullFromUrl(dest.video.storageUrl, tiktokPullFromUrlPrefixes());
  let sourceInfo: TikTokSourceInfo;
  let transfer: TikTokTransferState;
  if (pull) {
    sourceInfo = { source: "PULL_FROM_URL", video_url: dest.video.storageUrl };
    transfer = { source: "PULL_FROM_URL", videoSize: facts.sizeBytes };
  } else {
    const plan = planTikTokChunks(facts.sizeBytes);
    sourceInfo = { source: "FILE_UPLOAD", video_size: facts.sizeBytes, chunk_size: plan.chunkSize, total_chunk_count: plan.totalChunkCount };
    transfer = {
      source: "FILE_UPLOAD",
      chunkSize: plan.chunkSize,
      totalChunkCount: plan.totalChunkCount,
      videoSize: facts.sizeBytes,
      nextChunk: 0,
      contentType: facts.contentType,
    };
  }

  // Marca ANTES de sair: se a resposta se perder, nunca reenviamos sozinhos.
  await markDestinationRequestStarted(dest.id, ctx.lockToken);
  ctx.initInFlight = true;
  ctx.apiCalled = true;
  const init = settings.mode === "direct"
    ? await initTikTokDirectPost(ctx.token, { postInfo: buildTikTokPostInfo(settings, dest.caption, creator as TikTokCreatorInfo), sourceInfo })
    : await initTikTokInboxUpload(ctx.token, { sourceInfo });
  ctx.initInFlight = false;
  if (transfer.source === "FILE_UPLOAD") {
    if (!init.uploadUrl) throw new TikTokApiError("O TikTok não devolveu o link de envio.", "invalid_response", null);
    transfer.uploadUrlEncrypted = encryptSecret(init.uploadUrl);
    transfer.uploadUrlIssuedAt = ctx.now().toISOString();
  }
  await saveTikTokProgress(dest.id, ctx.lockToken, {
    publishId: init.publishId,
    phase: transfer.source === "FILE_UPLOAD" ? "uploading" : "uploaded",
    transferState: transfer,
  });
  await clearDestinationRequestStarted(dest.id, ctx.lockToken);
  dest.publishId = init.publishId;
  dest.transferState = transfer;
  dest.phase = transfer.source === "FILE_UPLOAD" ? "uploading" : "uploaded";
  logPublicationEvent({ event: "tiktok.publish.initialized", platform: "tiktok", destinationId: dest.id, phase: dest.phase });

  if (transfer.source === "FILE_UPLOAD" && (await uploadRemainingChunks(ctx, transfer)) === "partial") return { status: "PROCESSING" };
  return checkStatus(ctx, init.publishId);
}

async function execute(ctx: Ctx): Promise<StepResult> {
  const { dest } = ctx;
  if (dest.publishId) {
    if (dest.phase === "uploading" && dest.transferState?.source === "FILE_UPLOAD") {
      if ((await uploadRemainingChunks(ctx, dest.transferState)) === "partial") return { status: "PROCESSING" };
    }
    return checkStatus(ctx, dest.publishId);
  }
  if (dest.requestStartedAt) {
    if (ctx.trigger === "scheduler") {
      throw new TikTokPublishValidationError(
        "Não foi possível confirmar se o TikTok recebeu a publicação. Confira o app do TikTok e use \"Tentar novamente\" só se o vídeo não aparecer.",
        "unknown_result",
      );
    }
    // A pessoa conferiu e pediu "Tentar novamente": pode iniciar de novo.
    await clearDestinationRequestStarted(dest.id, ctx.lockToken);
    await recordDestinationAttempt({ destinationId: dest.id, trigger: ctx.trigger, outcome: "reconciled", errorSanitized: "Envio anterior sem confirmação; reenviado a pedido da pessoa." });
    dest.requestStartedAt = null;
  }
  return startNewPublish(ctx);
}

export interface TikTokPublishOptions {
  trigger: TikTokPublishTrigger;
  claimed?: { destination: ClaimedDestination; lockToken: string };
  now?: () => Date;
  /** Até quando (epoch ms) pode continuar enviando partes nesta execução. */
  deadline?: number;
}

/** Publica (ou retoma) UM destino TikTok. */
export async function publishTikTokDestination(
  destinationId: string,
  userId: string,
  options: TikTokPublishOptions = { trigger: "manual" },
): Promise<TikTokPublishOutcome> {
  if (!tiktokEnabled()) throw new TikTokPublishError("A integração com o TikTok está desativada neste ambiente.", "disabled");
  const now = options.now ?? (() => new Date());
  let lockToken: string;
  let claimed: ClaimedDestination | null;
  if (options.claimed) {
    lockToken = options.claimed.lockToken;
    claimed = options.claimed.destination;
  } else {
    lockToken = randomUUID();
    claimed = await claimDestinationForManualPublish(destinationId, userId, lockToken, TIKTOK_LOCK_TTL_SECONDS);
  }
  if (!claimed) {
    const current = await getDestinationStatus(destinationId, userId);
    if (current === "PUBLISHED") return "PUBLISHED";
    if (current === "PROCESSING") return "PROCESSING";
    if (current === "SENT_TO_INBOX") return "SENT_TO_INBOX";
    if (current === "AWAITING_USER") {
      throw new TikTokPublishError("Revise e confirme as configurações do TikTok antes de enviar.", "privacy");
    }
    if (current === null) throw new TikTokPublishError("Destino de publicação não encontrado.", "validation");
    throw new TikTokPublishError(current === "CANCELLED" ? "A publicação no TikTok foi cancelada." : "Esta publicação no TikTok não pode ser enviada agora.", "validation");
  }

  const dest = await getTikTokDestinationForPublish(destinationId, userId);
  const logBase = {
    platform: "tiktok",
    destinationId,
    publicationId: claimed.postId,
    trigger: options.trigger,
    attempt: claimed.attemptsCount + 1,
    executionId: lockToken,
    externalAccountId: dest?.openId,
  };
  const audit = { executionId: lockToken, externalAccountId: dest?.openId ?? null, selectionSource: null };
  const ctx: Ctx | null = dest
    ? { dest, token: "", scopes: [], lockToken, trigger: options.trigger, now, deadline: options.deadline ?? Date.now() + DEFAULT_DEADLINE_MS, apiCalled: false, initInFlight: false }
    : null;
  logPublicationEvent({ ...logBase, event: "tiktok.publish.start", status: "PROCESSING" });

  try {
    if (!dest || !ctx) throw new TikTokPublishValidationError("Destino de publicação não encontrado.", "validation");
    if (!dest.settings || !dest.consentRecordedAt) {
      throw new TikTokPublishValidationError("Confirme as configurações e o consentimento de publicação no TikTok.", "privacy", "needs_user");
    }
    // A conta do destino precisa ser a MESMA (mesmo open_id) e do mesmo usuário — nunca outra conta.
    if (!dest.accountRef || dest.accountOpenId !== dest.openId || dest.accountStatus === "revoked") {
      throw new TikTokPublishValidationError("A conta do TikTok foi desconectada. Conecte-a novamente para publicar.", "account_disconnected");
    }
    try {
      const access = await getValidTikTokAccessToken(dest.accountRef, userId, { now: now() });
      ctx.token = access.accessToken;
      ctx.scopes = access.scopes;
    } catch (error) {
      if (error instanceof TikTokAccountUnavailableError) throw new TikTokPublishValidationError(error.message, error.reason);
      throw error;
    }

    const result = await execute(ctx);
    if (result.status === "PUBLISHED") {
      await markDestinationPublished(dest.id, lockToken, result.externalId, result.url);
      await recordDestinationAttempt({ destinationId: dest.id, trigger: options.trigger, outcome: "success", externalId: result.externalId, ...audit, apiCalled: true });
      await syncFacebookOnlyParentStatus(dest.postId);
      logPublicationEvent({ ...logBase, event: "tiktok.publish.done", status: "PUBLISHED", externalId: result.externalId, apiCalled: true });
      return "PUBLISHED";
    }
    if (result.status === "SENT_TO_INBOX") {
      await markTikTokDestinationStatus(dest.id, lockToken, "SENT_TO_INBOX", null, null);
      await recordDestinationAttempt({ destinationId: dest.id, trigger: options.trigger, outcome: "success", externalId: dest.publishId, ...audit, apiCalled: true });
      await syncFacebookOnlyParentStatus(dest.postId);
      logPublicationEvent({ ...logBase, event: "tiktok.publish.sent_to_inbox", status: "SENT_TO_INBOX", apiCalled: true });
      return "SENT_TO_INBOX";
    }
    const since = claimed.processingStartedAt ? new Date(claimed.processingStartedAt).getTime() : now().getTime();
    if (now().getTime() - since > MAX_PROCESSING_MS) {
      throw new TikTokPublishValidationError("O TikTok não concluiu o processamento a tempo. Confira o app do TikTok antes de tentar novamente.", "unknown_result");
    }
    await releaseDestinationForResume(dest.id, lockToken, new Date(now().getTime() + RESUME_DELAY_MS));
    await recordDestinationAttempt({ destinationId: dest.id, trigger: options.trigger, outcome: "pending", ...audit, apiCalled: ctx.apiCalled });
    await syncFacebookOnlyParentStatus(dest.postId);
    logPublicationEvent({ ...logBase, event: "tiktok.publish.pending", status: "PROCESSING", phase: dest.phase ?? undefined });
    return "PROCESSING";
  } catch (error) {
    const statusFailure = error instanceof TikTokStatusFailure ? error : null;
    const classified = statusFailure ? statusFailure.classified : classifyTikTokError(error);
    logPublicationEvent({ ...logBase, event: "tiktok.publish.error", status: "ERROR", errorKind: classified.reason });
    const apiCalled = Boolean(ctx?.apiCalled);

    // O TikTok respondeu com erro à inicialização: nada foi criado → libera novo envio.
    if (ctx?.initInFlight && error instanceof TikTokApiError && !error.unknownOutcome) {
      await clearDestinationRequestStarted(destinationId, lockToken).catch(() => undefined);
    }
    // Falha confirmada pelo TikTok, ou link de envio vencido: a próxima tentativa recomeça do zero.
    if (statusFailure || (error instanceof TikTokApiError && error.code === "upload_url_expired")) {
      await saveTikTokProgress(destinationId, lockToken, { publishId: null, phase: null, transferState: null }).catch(() => undefined);
    }
    if (dest?.accountRef && needsTikTokReconnect(classified.reason) && classified.reason !== "account_disconnected") {
      await setTikTokAccountStatus(dest.accountRef, userId, "needs_reconnect", classified.message).catch(() => undefined);
    }

    if (classified.kind === "needs_user") {
      await markTikTokDestinationStatus(destinationId, lockToken, "AWAITING_USER", classified.message, classified.reason);
      await recordDestinationAttempt({ destinationId, trigger: options.trigger, outcome: "blocked", errorSanitized: classified.message, errorReason: classified.reason, ...audit, apiCalled });
      if (dest) await syncFacebookOnlyParentStatus(dest.postId);
      logPublicationEvent({ ...logBase, event: "tiktok.publish.awaiting_user", status: "AWAITING_USER", errorKind: classified.reason });
      return "AWAITING_USER";
    }

    if (classified.kind === "transient") {
      const backoff = computeNextRetryAt(claimed.attemptsCount, now());
      const retryAt = backoff && classified.reason === "daily_limit" ? new Date(Math.max(backoff.getTime(), now().getTime() + DAILY_LIMIT_RETRY_MS)) : backoff;
      if (retryAt) {
        await scheduleDestinationRetry(destinationId, lockToken, classified.message, classified.reason, retryAt);
        await recordDestinationAttempt({ destinationId, trigger: options.trigger, outcome: "failure", errorSanitized: classified.message, errorReason: classified.reason, ...audit, apiCalled });
        if (dest) await syncFacebookOnlyParentStatus(dest.postId);
        logPublicationEvent({ ...logBase, event: "tiktok.publish.retry_scheduled", status: "SCHEDULED", nextAttemptAt: retryAt.toISOString() });
        return "RETRY_SCHEDULED";
      }
    }

    // Com publish_id salvo e sem confirmação de falha do TikTok, o resultado é
    // desconhecido: "Precisa de verificação" (a retomada só consulta o status).
    const pendingAtTikTok = Boolean(dest?.publishId) && !statusFailure && !(error instanceof TikTokApiError && error.code === "upload_url_expired");
    const finalStatus = classified.reason === "unknown_result" || pendingAtTikTok ? "NEEDS_REVIEW" : "FAILED";
    await markDestinationFailed(destinationId, lockToken, classified.message, classified.reason, finalStatus);
    await recordDestinationAttempt({ destinationId, trigger: options.trigger, outcome: "failure", errorSanitized: classified.message, errorReason: classified.reason, ...audit, apiCalled });
    if (dest) await syncFacebookOnlyParentStatus(dest.postId);
    logPublicationEvent({ ...logBase, event: "tiktok.publish.failed", status: finalStatus, errorKind: classified.reason });
    throw new TikTokPublishError(classified.message, classified.reason);
  }
}

export interface TikTokDestinationResult {
  destinationId: string;
  accountName: string | null;
  status: TikTokPublishOutcome | "FAILED";
  error?: string;
  reason?: string;
}

/** "Publicar agora" de uma publicação: cada destino TikTok ainda não concluído. Nunca lança. */
export async function publishTikTokDestinationsForPost(
  postId: string,
  userId: string,
  trigger: TikTokPublishTrigger = "manual",
  /** Até quando (epoch ms) pode enviar partes nesta requisição; o resto segue no agendador. */
  deadline?: number,
): Promise<TikTokDestinationResult[]> {
  const destinations = await listDestinationsForPost(postId, userId);
  const results: TikTokDestinationResult[] = [];
  for (const destination of destinations) {
    if (destination.platform !== "tiktok" || destination.status === "CANCELLED") continue;
    if (destination.status === "PUBLISHED" || destination.status === "SENT_TO_INBOX" || destination.status === "AWAITING_USER") {
      results.push({ destinationId: destination.id, accountName: destination.accountName, status: destination.status });
      continue;
    }
    try {
      const status = await publishTikTokDestination(destination.id, userId, { trigger, deadline });
      results.push({ destinationId: destination.id, accountName: destination.accountName, status });
    } catch (error) {
      results.push({
        destinationId: destination.id,
        accountName: destination.accountName,
        status: "FAILED",
        error: error instanceof TikTokPublishError ? error.message : "Não foi possível publicar no TikTok.",
        reason: error instanceof TikTokPublishError ? error.reason : "other",
      });
    }
  }
  return results;
}
