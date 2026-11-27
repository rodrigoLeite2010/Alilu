export type YoutubeVisibility = "private" | "unlisted" | "public";

export interface YoutubeRadarDashboard {
  configured: boolean;
  channel: { id: string; title: string; needsReconnect: boolean; disconnected: boolean } | null;
  jobs: Array<{
    id: string;
    sourceVideoId: string;
    title: string | null;
    caption: string | null;
    status: "QUEUED" | "RUNNING" | "PUBLISHED" | "FAILED";
    visibility: YoutubeVisibility;
    publishedVisibility: YoutubeVisibility | null;
    publishNow: boolean;
    publishedVideoId: string | null;
    error: string | null;
  }>;
}
