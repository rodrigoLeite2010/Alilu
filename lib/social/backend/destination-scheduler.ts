import "server-only";
import { randomUUID } from "node:crypto";
import { logPublicationEvent } from "@/lib/instagram/backend/publication-log";
import { claimNextDueDestination, type DestinationPlatform } from "@/lib/facebook/backend/social-destination-repository";
import { FACEBOOK_LOCK_TTL_SECONDS, FacebookPublishError, publishFacebookDestination } from "@/lib/facebook/backend/facebook-publish-service";
import { TIKTOK_LOCK_TTL_SECONDS, TikTokPublishError, publishTikTokDestination } from "@/lib/tiktok/backend/tiktok-publish-service";
import { tiktokEnabled } from "@/lib/tiktok/backend/tiktok-config";

/**
 * Agendador ÚNICO dos destinos extras (Facebook e TikTok) de uma
 * publicação. Roda dentro do MESMO cron do Instagram
 * (/api/cron/instagram-publish): nenhum cron novo e nenhuma consulta extra
 * por rede — cada volta do loop faz UM claim atômico que já considera
 * todas as plataformas habilitadas, e despacha para a camada de publicação
 * da rede. O TikTok só entra quando TIKTOK_ENABLED=true (com a flag
 * desligada, destinos TikTok ficam parados, sem consumo de banco/API).
 */

export interface SocialSchedulerResult {
  destinationId: string;
  platform: DestinationPlatform;
  status: string;
  error?: string;
}

export function enabledSchedulerPlatforms(): DestinationPlatform[] {
  return tiktokEnabled() ? ["facebook", "tiktok"] : ["facebook"];
}

export async function runSocialDestinationsScheduler(options: { limit?: number; timeBudgetMs?: number } = {}): Promise<SocialSchedulerResult[]> {
  const limit = Math.min(Math.max(options.limit ?? 5, 1), 20);
  const budget = options.timeBudgetMs ?? 20_000;
  const startedAt = Date.now();
  const results: SocialSchedulerResult[] = [];
  if (budget <= 0) {
    logPublicationEvent({ event: "social.scheduler.deferred", claimed: 0, durationMs: 0 });
    return results;
  }
  const platforms = enabledSchedulerPlatforms();
  while (results.length < limit && Date.now() - startedAt < budget) {
    const lockToken = randomUUID();
    const claimed = await claimNextDueDestination(lockToken, Math.max(FACEBOOK_LOCK_TTL_SECONDS, TIKTOK_LOCK_TTL_SECONDS), platforms);
    if (!claimed) break;
    try {
      const status = claimed.platform === "tiktok"
        ? await publishTikTokDestination(claimed.id, claimed.userId, {
            trigger: "scheduler",
            claimed: { destination: claimed, lockToken },
            // Partes do vídeo só enquanto houver orçamento; o resto fica para o próximo disparo.
            deadline: startedAt + budget,
          })
        : await publishFacebookDestination(claimed.id, claimed.userId, { trigger: "scheduler", claimed: { destination: claimed, lockToken } });
      results.push({ destinationId: claimed.id, platform: claimed.platform, status });
    } catch (error) {
      const message = error instanceof FacebookPublishError || error instanceof TikTokPublishError ? error.message : "Falha ao publicar.";
      results.push({ destinationId: claimed.id, platform: claimed.platform, status: "FAILED", error: message });
    }
  }
  logPublicationEvent({ event: "social.scheduler.run", claimed: results.length, durationMs: Date.now() - startedAt });
  return results;
}
