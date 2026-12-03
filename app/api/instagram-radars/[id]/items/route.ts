import { NextResponse } from "next/server";
import { radarErrorResponse } from "@/lib/instagram-radar/backend/radar-dto";
import { removePublishedRadarItems } from "@/lib/instagram-radar/backend/radar-service";
import { badBody, readJsonBody, requireSessionUserId, unauthenticated } from "@/lib/video-queue/backend/route-helpers";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const userId = await requireSessionUserId();
  if (!userId) return unauthenticated();
  const body = await readJsonBody(request);
  if (!body) return badBody();
  const { id } = await params;

  try {
    const removedIds = await removePublishedRadarItems(userId, id, body.itemIds);
    return NextResponse.json({ removedIds });
  } catch (error) {
    return radarErrorResponse(error, "published_items.remove.failed");
  }
}
