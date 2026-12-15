import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { TikTokFlowError, handleTikTokCallback } from "@/lib/tiktok/backend/tiktok-oauth-service";
import { tiktokEnabledForUser } from "@/lib/tiktok/backend/tiktok-access";

export const dynamic = "force-dynamic";

/**
 * Callback do Login Kit do TikTok (https://alilu.com.br/api/tiktok/oauth/callback).
 * Valida o state (assinatura, validade, uso único e MESMO usuário da
 * sessão), troca o code por tokens no servidor e nunca devolve token ao
 * navegador.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.redirect(new URL("/instagram/painel?status=erro&mensagem=sessao-meta-expirada", request.url));
  if (!(await tiktokEnabledForUser(userId))) return NextResponse.redirect(new URL("/instagram/painel?status=erro&mensagem=tiktok-indisponivel", request.url));
  try {
    const result = await handleTikTokCallback({
      userId,
      state: url.searchParams.get("state"),
      code: url.searchParams.get("code"),
      error: url.searchParams.get("error"),
      requestUrl: request.url,
    });
    const target = new URL(result.returnTo ?? "/instagram/painel", request.url);
    target.searchParams.set("status", "tiktok-conectado");
    if (result.missingScopes.length > 0) target.searchParams.set("tiktokEscopos", "parciais");
    return NextResponse.redirect(target);
  } catch (error) {
    const code = error instanceof TikTokFlowError ? error.code : "tiktok-oauth-falhou";
    return NextResponse.redirect(new URL(`/instagram/painel?status=erro&mensagem=${encodeURIComponent(code)}`, request.url));
  }
}
