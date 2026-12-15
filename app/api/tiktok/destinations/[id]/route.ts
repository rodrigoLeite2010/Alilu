import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDestinationForUser } from "@/lib/facebook/backend/social-destination-repository";
import { toDestinationView } from "@/lib/facebook/backend/social-destinations-service";
import { getPostDetailsForUser } from "@/lib/instagram/backend/instagram-post-repository";
import { parseTikTokSettings } from "@/lib/tiktok/tiktok-rules";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Dados para "Revisar e confirmar" um destino TikTok (do próprio usuário; nunca token). */
export async function GET(_request: Request, { params }: RouteParams) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await params;
  const destination = await getDestinationForUser(id, userId).catch(() => null);
  if (!destination || destination.platform !== "tiktok") return NextResponse.json({ error: "Destino do TikTok não encontrado." }, { status: 404 });
  const post = await getPostDetailsForUser(destination.postId, userId);
  if (!post) return NextResponse.json({ error: "Publicação não encontrada." }, { status: 404 });
  const video = post.items.find((item) => item.mediaType === "video");
  return NextResponse.json({
    destination: toDestinationView(destination),
    accountId: destination.tiktokAccountRef,
    settings: parseTikTokSettings(destination.platformSettings),
    captionOverride: destination.captionOverride,
    post: {
      id: post.id,
      caption: post.caption,
      status: post.status,
      scheduledAt: post.scheduledAtUtc ?? null,
      videoUrl: video?.storageUrl ?? null,
    },
  });
}
