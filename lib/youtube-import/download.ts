export const YOUTUBE_DOWNLOAD_BATCH_LIMIT = 5;
export const YOUTUBE_DOWNLOAD_MAX_MB = 100;
export const YOUTUBE_DOWNLOAD_MAX_MINUTES = 30;
export const YOUTUBE_SOURCE_MAX_SECONDS = 12 * 60 * 60;

export interface YoutubeSection {
  start: number;
  end: number;
}

export function isYoutubeSection(value: unknown): value is YoutubeSection {
  if (!value || typeof value !== "object" || !("start" in value) || !("end" in value)) return false;
  const { start, end } = value;
  return typeof start === "number" && typeof end === "number" && Number.isInteger(start) && Number.isInteger(end) &&
    start >= 0 && end <= YOUTUBE_SOURCE_MAX_SECONDS && end > start && end - start <= YOUTUBE_DOWNLOAD_MAX_MINUTES * 60;
}

export const youtubeSectionHeader = "X-Alilu-Video-Section";
export const youtubeSectionValue = ({ start, end }: YoutubeSection) => `${start}-${end}`;
