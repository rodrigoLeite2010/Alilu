import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { listTikTokAccountsForUser } from "@/lib/tiktok/backend/tiktok-account-repository";
import { tiktokAppAudited } from "@/lib/tiktok/backend/tiktok-config";
import { tiktokEnabledForUser } from "@/lib/tiktok/backend/tiktok-access";
import { TIKTOK_SCOPES, availableTikTokModes } from "@/lib/tiktok/tiktok-rules";

export const dynamic = "force-dynamic";

/** Contas TikTok do usuário (NUNCA devolve token). `configured: false` = integração desligada. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  if (!(await tiktokEnabledForUser(userId))) return NextResponse.json({ configured: false, requiredScopes: TIKTOK_SCOPES, accounts: [] });
  const accounts = await listTikTokAccountsForUser(userId);
  return NextResponse.json({
    configured: true,
    audited: tiktokAppAudited(),
    requiredScopes: TIKTOK_SCOPES,
    accounts: accounts.map((account) => ({
      id: account.id,
      displayName: account.displayName,
      username: account.username,
      avatarUrl: account.avatarUrl,
      status: account.hasToken ? account.status : "revoked",
      scopes: account.scopes,
      modes: availableTikTokModes(account.scopes),
      accessTokenExpiresAt: account.accessTokenExpiresAt,
      refreshTokenExpiresAt: account.refreshTokenExpiresAt,
      lastErrorSanitized: account.lastErrorSanitized,
      lastCheckedAt: account.lastCheckedAt,
      connectedAt: account.connectedAt,
    })),
  });
}
