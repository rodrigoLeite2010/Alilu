import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { TikTokAccountUnavailableError, getCreatorInfoForAccount } from "@/lib/tiktok/backend/tiktok-oauth-service";
import { getTikTokAccountForUser } from "@/lib/tiktok/backend/tiktok-account-repository";
import { classifyTikTokError } from "@/lib/tiktok/backend/tiktok-errors";
import { tiktokEnabledForUser } from "@/lib/tiktok/backend/tiktok-access";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Informações ATUAIS do criador (creator_info/query), consultadas sempre que
 * a tela de publicação abre — exigência das diretrizes do TikTok: apelido,
 * opções de privacidade, interações permitidas e duração máxima.
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  if (!(await tiktokEnabledForUser(userId))) return NextResponse.json({ error: "A integração com o TikTok está desativada." }, { status: 404 });
  const { id } = await params;
  const account = await getTikTokAccountForUser(id, userId);
  if (!account) return NextResponse.json({ error: "Conta do TikTok não encontrada." }, { status: 404 });
  if (!account.scopes.includes("video.publish")) {
    return NextResponse.json({ creator: null, directAvailable: false });
  }
  try {
    const creator = await getCreatorInfoForAccount(id, userId);
    return NextResponse.json({ creator, directAvailable: true });
  } catch (error) {
    if (error instanceof TikTokAccountUnavailableError) return NextResponse.json({ error: error.message, reason: error.reason }, { status: 409 });
    const classified = classifyTikTokError(error);
    // Ex.: limite diário atingido — a tela deve impedir a publicação e pedir para tentar mais tarde.
    return NextResponse.json({ error: classified.message, reason: classified.reason }, { status: classified.kind === "transient" ? 503 : 409 });
  }
}
