import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { startTikTokConnect } from "@/lib/tiktok/backend/tiktok-oauth-service";
import { tiktokEnabledForUser } from "@/lib/tiktok/backend/tiktok-access";

export const dynamic = "force-dynamic";

/** Inicia a conexão da conta TikTok (Login Kit, OAuth 2.0). */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.redirect(new URL("/entrar?callbackUrl=%2Finstagram%2Fpainel", request.url));
  if (!(await tiktokEnabledForUser(session.user.id))) return NextResponse.redirect(new URL("/instagram/painel?status=erro&mensagem=tiktok-indisponivel", request.url));
  const returnTo = new URL(request.url).searchParams.get("returnTo");
  try {
    return NextResponse.redirect(await startTikTokConnect(session.user.id, request.url, returnTo));
  } catch {
    return NextResponse.redirect(new URL("/instagram/painel?status=erro&mensagem=tiktok-indisponivel", request.url));
  }
}
