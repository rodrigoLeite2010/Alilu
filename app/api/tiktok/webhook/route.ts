import { NextResponse } from "next/server";
import { tiktokCredentials, tiktokEnabled } from "@/lib/tiktok/backend/tiktok-config";
import { handleTikTokWebhookEvent, verifyTikTokSignature } from "@/lib/tiktok/backend/tiktok-webhook";

export const dynamic = "force-dynamic";

/** Recebe webhooks do TikTok (assinatura HMAC obrigatória). Ver lib/tiktok/backend/tiktok-webhook.ts. */
export async function POST(request: Request) {
  if (!tiktokEnabled()) return NextResponse.json({ ok: true, ignored: true });
  const raw = await request.text();
  const { clientSecret } = tiktokCredentials();
  if (!verifyTikTokSignature(request.headers.get("tiktok-signature"), raw, clientSecret)) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }
  let payload: unknown = null;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }
  const outcome = await handleTikTokWebhookEvent(payload).catch(() => null);
  console.info(JSON.stringify({ scope: "tiktok", event: "webhook.received", type: outcome?.event ?? "unknown", handled: outcome?.handled ?? "error", affected: outcome?.affected ?? 0 }));
  // 200 sempre que a assinatura é válida: o TikTok não precisa reenviar.
  return NextResponse.json({ ok: true });
}
