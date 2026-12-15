import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { FacebookPublishError, publishFacebookDestination } from "@/lib/facebook/backend/facebook-publish-service";
import { getDestinationForUser } from "@/lib/facebook/backend/social-destination-repository";
import { TikTokPublishError, publishTikTokDestination } from "@/lib/tiktok/backend/tiktok-publish-service";

export const maxDuration = 60;

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * "Tentar novamente" de UM destino (só o Facebook ou só o TikTok). Não toca
 * no Instagram nem nos outros destinos. Antes de qualquer novo envio, a
 * camada de publicação confere se um envio anterior já foi concluído
 * (Facebook: posts da Página; TikTok: status do publish_id salvo).
 */
export async function POST(_request: Request, { params }: RouteParams) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await params;
  const destination = await getDestinationForUser(id, userId).catch(() => null);
  if (!destination) return NextResponse.json({ error: "Destino de publicação não encontrado." }, { status: 404 });
  if (destination.platform === "tiktok") {
    try {
      const status = await publishTikTokDestination(id, userId, { trigger: "retry" });
      return NextResponse.json({ status });
    } catch (error) {
      const message = error instanceof TikTokPublishError ? error.message : "Não foi possível publicar no TikTok.";
      const reason = error instanceof TikTokPublishError ? error.reason : "other";
      return NextResponse.json({ error: message, reason }, { status: 400 });
    }
  }
  try {
    const status = await publishFacebookDestination(id, userId, { trigger: "retry" });
    return NextResponse.json({ status });
  } catch (error) {
    const message = error instanceof FacebookPublishError ? error.message : "Não foi possível publicar no Facebook.";
    const reason = error instanceof FacebookPublishError ? error.reason : "other";
    return NextResponse.json({ error: message, reason }, { status: 400 });
  }
}
