import { utcToZonedInputs, zonedDateTimeToUtc } from "@/lib/instagram/schedule-time";
import type { YoutubeImportError } from "@/lib/youtube-import/backend/errors";

const minute = 60_000;
const day = 24 * 60 * minute;
const pacific = "America/Los_Angeles";

export function getUploadPause(error: YoutubeImportError | null, channelId: string, now: Date) {
  if (!error) return null;
  let scope = `channel:${channelId}`;
  let until: number;

  switch (error.code) {
    case "UPLOAD_CHANNEL_LIMIT":
      until = now.getTime() + day;
      break;
    case "UPLOAD_PROJECT_QUOTA": {
      scope = "project";
      const tomorrow = new Date(`${utcToZonedInputs(now, pacific).date}T00:00:00Z`);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      until = zonedDateTimeToUtc(tomorrow.toISOString().slice(0, 10), "00:00", pacific).getTime();
      break;
    }
    case "UPLOAD_RATE_LIMIT":
      until = now.getTime() + 5 * minute;
      break;
    default:
      return null;
  }

  const header = error.details.retryAfter;
  if (typeof header === "string") {
    const retryAt = /^\d+$/.test(header) ? now.getTime() + Number(header) * 1000 : Date.parse(header);
    if (Number.isFinite(retryAt)) until = Math.max(until, Math.min(retryAt, now.getTime() + 7 * day));
  }

  return { scope, until: new Date(until).toISOString(), reason: error.message };
}
