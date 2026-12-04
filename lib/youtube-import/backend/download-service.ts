import "server-only";
import { createHash } from "node:crypto";
import { isValidYoutubeVideoId } from "../url";
import { youtubeSectionHeader, youtubeSectionValue, type YoutubeSection } from "../download";
import { runYoutubeDownload } from "./download-engine";
import { YoutubeImportError } from "./errors";

export async function downloadYoutubeVideo(userId: string, videoId: string, signal: AbortSignal, section?: YoutubeSection): Promise<Response> {
  const url = process.env.YOUTUBE_DOWNLOAD_WORKER_URL;
  const token = process.env.YOUTUBE_DOWNLOAD_WORKER_TOKEN;
  if (!url && !token) return runYoutubeDownload(userId, videoId, signal, section);

  if (!isValidYoutubeVideoId(videoId)) {
    throw new YoutubeImportError("Link do YouTube inválido.", "INVALID_URL", 400);
  }
  const endpoint = url && URL.canParse(url) ? new URL(url) : null;
  const localWorker = endpoint?.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname);
  if (!endpoint || endpoint.username || endpoint.password || !token || !(endpoint.protocol === "https:" || localWorker)) {
    throw new YoutubeImportError("O serviço de download está com a configuração incompleta.", "DOWNLOAD_UNAVAILABLE", 503);
  }

  const timeout = AbortSignal.timeout(section ? 190_000 : 160_000);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ videoId, userKey: createHash("sha256").update(userId).digest("hex"), section }),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([signal, timeout]),
    });
  } catch {
    if (signal.aborted) throw new YoutubeImportError("Download cancelado.", "DOWNLOAD_CANCELLED", 499);
    if (timeout.aborted) throw new YoutubeImportError("O vídeo demorou demais para responder. Tente novamente.", "DOWNLOAD_TIMEOUT", 504);
    throw new YoutubeImportError("O servidor de download está indisponível. Tente novamente.", "DOWNLOAD_UNAVAILABLE", 503);
  }

  const contentType = response.headers.get("Content-Type")?.split(";")[0];
  if (section && (response.ok || response.status === 422) && response.headers.get(youtubeSectionHeader) !== youtubeSectionValue(section)) {
    await response.body?.cancel().catch(() => {});
    throw new YoutubeImportError("O servidor de download precisa ser atualizado para dividir vídeos.", "SECTION_WORKER_UPDATE", 503);
  }
  if (response.ok && response.body && contentType === "video/mp4") {
    return new Response(response.body, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="youtube-${videoId}.mp4"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  if ([422, 429, 499, 503, 504].includes(response.status) && contentType === "application/json") {
    const data = await response.json().catch(() => null);
    if (typeof data?.error === "string" && typeof data.code === "string") {
      throw new YoutubeImportError(data.error, data.code, response.status);
    }
  }
  if (!response.bodyUsed) await response.body?.cancel().catch(() => {});
  throw new YoutubeImportError("O servidor de download devolveu uma resposta inválida.", "DOWNLOAD_UNAVAILABLE", 503);
}
