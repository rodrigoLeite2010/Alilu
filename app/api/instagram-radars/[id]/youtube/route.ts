import { after, NextResponse } from "next/server";
import { radarErrorResponse } from "@/lib/instagram-radar/backend/radar-dto";
import { readJsonBody, requireSessionUserId, unauthenticated, badBody } from "@/lib/video-queue/backend/route-helpers";
import { YoutubeImportError } from "@/lib/youtube-import/backend/errors";
import { mutateYoutubeRadar, runYoutubeRadarTick, youtubeRadarDashboard } from "@/lib/youtube-radar/backend/service";

export const maxDuration = 300;

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  const userId = await requireSessionUserId();
  if (!userId) return unauthenticated();
  const { id } = await params;
  try {
    return NextResponse.json(await youtubeRadarDashboard(userId, id), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return radarErrorResponse(error, "youtube.dashboard.failed");
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  const userId = await requireSessionUserId();
  if (!userId) return unauthenticated();
  const body = await readJsonBody(request);
  if (!body) return badBody();
  const { id } = await params;
  try {
    const result = await mutateYoutubeRadar(userId, id, body);
    if (result.queued > 0) {
      after(async () => {
        await runYoutubeRadarTick({ radarId: id }).catch(() => console.error("[youtube-radar] Falha no disparo imediato."));
      });
    }
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof YoutubeImportError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.httpStatus });
    return radarErrorResponse(error, "youtube.update.failed");
  }
}
