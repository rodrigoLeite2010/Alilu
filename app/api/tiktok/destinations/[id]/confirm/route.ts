import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDestinationForUser } from "@/lib/facebook/backend/social-destination-repository";
import { getPostDetailsForUser } from "@/lib/instagram/backend/instagram-post-repository";
import {
  TikTokDestinationError,
  confirmTikTokDestinationSettings,
  readTikTokDestination,
} from "@/lib/tiktok/backend/tiktok-destinations-service";
import { TikTokPublishError, publishTikTokDestination } from "@/lib/tiktok/backend/tiktok-publish-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * "Revisar e confirmar" um destino TikTok que aguarda a pessoa (ou que
 * falhou e será reenviado só ao TikTok). Corpo: { accountId, caption?,
 * settings, consent: true, publishNow?: boolean }. A conta precisa ser a
 * MESMA do destino. Instagram e Facebook não são tocados.
 */
export async function POST(request: Request, { params }: RouteParams) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  const destination = await getDestinationForUser(id, userId).catch(() => null);
  if (!destination || destination.platform !== "tiktok") return NextResponse.json({ error: "Destino do TikTok não encontrado." }, { status: 404 });
  const parsed = readTikTokDestination(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!parsed.value) return NextResponse.json({ error: "Configurações do TikTok ausentes." }, { status: 400 });
  if (parsed.value.accountId !== destination.tiktokAccountRef) {
    return NextResponse.json({ error: "A conta do TikTok não pode ser trocada aqui." }, { status: 400 });
  }
  const post = await getPostDetailsForUser(destination.postId, userId);
  if (!post) return NextResponse.json({ error: "Publicação não encontrada." }, { status: 404 });
  try {
    await confirmTikTokDestinationSettings(id, userId, parsed.value, {
      postType: post.postType,
      hasVideo: post.items.some((item) => item.mediaType === "video"),
      mainCaption: post.caption,
      releaseNow: body.publishNow === true,
    });
  } catch (error) {
    const message = error instanceof TikTokDestinationError ? error.message : "Não foi possível confirmar as configurações do TikTok.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  if (body.publishNow !== true) return NextResponse.json({ status: "SCHEDULED" });
  try {
    return NextResponse.json({ status: await publishTikTokDestination(id, userId, { trigger: "manual" }) });
  } catch (error) {
    const message = error instanceof TikTokPublishError ? error.message : "Não foi possível publicar no TikTok.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
