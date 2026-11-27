import { NextRequest, NextResponse } from "next/server";
import { decryptSecret } from "@/lib/instagram/backend/encryption";
import { requireSessionUserId } from "@/lib/video-queue/backend/route-helpers";
import { YoutubeImportError } from "@/lib/youtube-import/backend/errors";
import { connectYoutubeChannel, youtubeOAuthConfig } from "@/lib/youtube-radar/backend/google";
import { saveYoutubeRadarChannel } from "@/lib/youtube-radar/backend/service";

export async function GET(request: NextRequest) {
  const userId = await requireSessionUserId();
  const config = youtubeOAuthConfig();
  const base = new URL(config?.redirectUri ?? request.url);
  const sealed = request.cookies.get("alilu_youtube_radar_oauth")?.value;
  const redirect = (path: string, status?: string) => {
    const url = new URL(path, base);
    if (status) url.searchParams.set("youtube", status);
    const response = NextResponse.redirect(url);
    response.cookies.set("alilu_youtube_radar_oauth", "", {
      path: base.pathname, maxAge: 0, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    });
    return response;
  };
  let attempt: { state: string; verifier: string; radarId: string; userId: string; expires: number };
  try {
    attempt = JSON.parse(decryptSecret(sealed ?? ""));
  } catch {
    return redirect("/instagram/radar");
  }
  const path = `/instagram/radar/${encodeURIComponent(attempt.radarId)}`;
  const code = request.nextUrl.searchParams.get("code");
  if (!userId || attempt.userId !== userId || attempt.expires < Date.now() || request.nextUrl.searchParams.get("state") !== attempt.state || !code) {
    return redirect(path, "cancelled");
  }
  try {
    const channel = await connectYoutubeChannel(code, attempt.verifier);
    await saveYoutubeRadarChannel(userId, attempt.radarId, channel);
    return redirect(path, "connected");
  } catch (error) {
    if (error instanceof YoutubeImportError && (error.code === "CHANNEL_IN_USE" || error.code === "WRONG_CHANNEL")) {
      return redirect(path, error.code === "CHANNEL_IN_USE" ? "in-use" : "wrong-channel");
    }
    return redirect(path, "failed");
  }
}
