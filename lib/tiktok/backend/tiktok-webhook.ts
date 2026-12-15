import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { markTikTokOpenIdRevoked } from "@/lib/tiktok/backend/tiktok-account-repository";
import { expediteTikTokStatusCheck } from "@/lib/tiktok/backend/tiktok-destination-repository";

/**
 * Webhooks do TikTok (https://alilu.com.br/api/tiktok/webhook).
 *
 * Assinatura (docs/en/webhooks-verification): cabeçalho
 * `TikTok-Signature: t=<timestamp>,s=<assinatura>`, onde assinatura =
 * HMAC-SHA256(client_secret, `${t}.${corpo_cru}`).
 *
 * Os eventos NUNCA marcam resultado de publicação: só antecipam a próxima
 * consulta oficial ao status/fetch (fonte da verdade). Assim um evento
 * duplicado, atrasado ou fora de ordem não causa estado errado.
 */

export const TIKTOK_WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

export function verifyTikTokSignature(header: string | null, rawBody: string, clientSecret: string, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!header || !clientSecret) return false;
  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const index = part.indexOf("=");
      return [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    }),
  );
  const timestamp = Number(parts.t);
  const signature = parts.s ?? "";
  if (!Number.isFinite(timestamp) || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  if (Math.abs(nowSeconds - timestamp) > TIKTOK_WEBHOOK_TOLERANCE_SECONDS) return false;
  const expected = createHmac("sha256", clientSecret).update(`${parts.t}.${rawBody}`).digest("hex");
  const left = Buffer.from(signature.toLowerCase());
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export interface TikTokWebhookOutcome {
  event: string;
  handled: "revoked" | "status_check" | "ignored";
  affected: number;
}

export async function handleTikTokWebhookEvent(payload: unknown): Promise<TikTokWebhookOutcome> {
  const body = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const event = typeof body.event === "string" ? body.event : "";
  const openId = typeof body.user_openid === "string" && body.user_openid ? body.user_openid : null;
  let content: Record<string, unknown> = {};
  if (typeof body.content === "string") {
    try {
      const parsed = JSON.parse(body.content) as unknown;
      if (parsed && typeof parsed === "object") content = parsed as Record<string, unknown>;
    } catch {
      content = {};
    }
  }
  if (event === "authorization.removed" && openId) {
    return { event, handled: "revoked", affected: await markTikTokOpenIdRevoked(openId) };
  }
  // Eventos de publicação (post.publish.* / video.publish.* / video.upload.*):
  // só antecipam a consulta de status do publish_id informado.
  const publishId = typeof content.publish_id === "string" ? content.publish_id : null;
  if (publishId && /^(post\.publish|video\.publish|video\.upload)\./.test(event)) {
    return { event, handled: "status_check", affected: await expediteTikTokStatusCheck(publishId, openId) };
  }
  return { event, handled: "ignored", affected: 0 };
}
