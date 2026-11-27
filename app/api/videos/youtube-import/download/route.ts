import { canUseImporter } from "@/lib/billing/backend/automation-access-service";
import { downloadYoutubeVideo } from "@/lib/youtube-import/backend/download-service";
import { YoutubeImportError, youtubeImportLimits } from "@/lib/youtube-import/backend/import-service";
import { readJsonBody, requireYoutubeImportUser, unauthorized, youtubeErrorResponse } from "@/lib/youtube-import/backend/route-helpers";
import { YOUTUBE_IMPORT_MESSAGES } from "@/lib/youtube-import/types";
import { parseYoutubeUrl } from "@/lib/youtube-import/url";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(request: Request) {
  const user = await requireYoutubeImportUser();
  if (!user) return unauthorized();

  try {
    const body = await readJsonBody(request);
    if (body?.authorized !== true) {
      throw new YoutubeImportError(YOUTUBE_IMPORT_MESSAGES.AUTHORIZATION_REQUIRED, "AUTHORIZATION_REQUIRED", 400);
    }
    const video = parseYoutubeUrl(typeof body.url === "string" ? body.url : "");
    if (!video.ok) throw new YoutubeImportError(video.message, video.code, 400);

    if (!user.isAdmin && youtubeImportLimits().requiresPaidPlan && !(await canUseImporter(user.userId)).allowed) {
      throw new YoutubeImportError("O importador faz parte dos planos pagos.", "PLAN_REQUIRED", 402);
    }
    return await downloadYoutubeVideo(user.userId, video.videoId, request.signal);
  } catch (error) {
    return youtubeErrorResponse(error, "download");
  }
}
