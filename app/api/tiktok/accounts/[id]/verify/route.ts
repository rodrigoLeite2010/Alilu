import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { verifyTikTokAccount } from "@/lib/tiktok/backend/tiktok-oauth-service";
import { getTikTokAccountForUser } from "@/lib/tiktok/backend/tiktok-account-repository";
import { tiktokEnabledForUser } from "@/lib/tiktok/backend/tiktok-access";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** "Verificar conexão": renova o token se preciso e consulta o TikTok. */
export async function POST(_request: Request, { params }: RouteParams) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  if (!(await tiktokEnabledForUser(userId))) return NextResponse.json({ error: "A integração com o TikTok está desativada." }, { status: 404 });
  const { id } = await params;
  if (!(await getTikTokAccountForUser(id, userId))) return NextResponse.json({ error: "Conta do TikTok não encontrada." }, { status: 404 });
  const result = await verifyTikTokAccount(id, userId);
  return NextResponse.json({ status: result.status, message: result.message });
}
