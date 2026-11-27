import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/instagram/backend/encryption";
import { radarErrorResponse } from "@/lib/instagram-radar/backend/radar-dto";
import { requireRadar } from "@/lib/instagram-radar/backend/radar-service";
import { requireSessionUserId, unauthenticated } from "@/lib/video-queue/backend/route-helpers";
import { YoutubeImportError } from "@/lib/youtube-import/backend/errors";
import { youtubeConsentUrl, youtubeOAuthConfig } from "@/lib/youtube-radar/backend/google";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireSessionUserId();
  if (!userId) return unauthenticated();
  const { id } = await params;
  try {
    const radar = await requireRadar(userId, id);
    if (radar.status === "ARCHIVED") throw new YoutubeImportError("Este Radar foi cancelado.", "ARCHIVED", 409);
    const config = youtubeOAuthConfig();
    if (!config) throw new YoutubeImportError("A conexão com o YouTube ainda precisa ser configurada.", "NOT_CONFIGURED", 503);
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const response = NextResponse.redirect(youtubeConsentUrl(state, createHash("sha256").update(verifier).digest("base64url")));
    response.cookies.set("alilu_youtube_radar_oauth", encryptSecret(JSON.stringify({ state, verifier, userId, radarId: radar.id, expires: Date.now() + 600_000 })), {
      path: new URL(config.redirectUri).pathname,
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600,
    });
    return response;
  } catch (error) {
    if (error instanceof YoutubeImportError) return NextResponse.json({ error: error.message }, { status: error.httpStatus });
    return radarErrorResponse(error, "youtube.connect.failed");
  }
}
