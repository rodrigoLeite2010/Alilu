import "server-only";
import { getDb } from "@/lib/db/client";
import { tiktokAllowedEmails, tiktokAllowedForEmail, tiktokEnabled } from "@/lib/tiktok/backend/tiktok-config";

/**
 * O TikTok está liberado para ESTE usuário? Flag + credenciais e, se
 * TIKTOK_ALLOWED_EMAILS estiver preenchida, o e-mail da conta do Alilu na lista.
 * Sem lista, não consulta o banco.
 */
export async function tiktokEnabledForUser(userId: string): Promise<boolean> {
  if (!tiktokEnabled()) return false;
  if (tiktokAllowedEmails().length === 0) return true;
  const db = getDb();
  const rows = await db`select email from users where id = ${userId} limit 1`;
  return tiktokAllowedForEmail((rows[0]?.email as string | null | undefined) ?? null);
}
