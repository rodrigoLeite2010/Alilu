import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { disconnectTikTokAccount } from "@/lib/tiktok/backend/tiktok-oauth-service";
import { countPendingTikTokDestinations } from "@/lib/tiktok/backend/tiktok-destination-repository";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Desconectar: revoga no TikTok (melhor esforço) e apaga os tokens. Agendamentos dessa conta passam a pedir reconexão. */
export async function DELETE(_request: Request, { params }: RouteParams) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await params;
  const pending = await countPendingTikTokDestinations(id, userId).catch(() => 0);
  const ok = await disconnectTikTokAccount(id, userId);
  if (!ok) return NextResponse.json({ error: "Conta do TikTok não encontrada." }, { status: 404 });
  return NextResponse.json({ status: "revoked", pendingPublications: pending });
}
