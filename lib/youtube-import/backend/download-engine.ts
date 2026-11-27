import { execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import { YOUTUBE_DOWNLOAD_MAX_MB, YOUTUBE_DOWNLOAD_MAX_MINUTES } from "../download";
import { canonicalYoutubeUrl, isValidYoutubeVideoId } from "../url";
import { YoutubeImportError } from "./errors";

const run = promisify(execFile);
const maxBytes = YOUTUBE_DOWNLOAD_MAX_MB * 1024 * 1024;
const downloadTimeoutMs = 110_000;
const sizeFilter = (bytes: number) => `[filesize<=?${bytes}][filesize_approx<=?${bytes}]`;
const videoFormat = "[ext=mp4][vcodec^=avc1][height<=720]";
const audioBudget = 25 * 1024 * 1024;
const combinedFormat = (protocol = "") => `b${videoFormat}${protocol}${sizeFilter(maxBytes)}`;
const separateFormat = (protocol = "") =>
  `bv${videoFormat}${protocol}${sizeFilter(maxBytes - audioBudget)}+ba[ext=m4a][audio_channels<=?2]${protocol}${sizeFilter(audioBudget)}`;
const httpsOnly = "[protocol=https]";
const progressiveFormats = `${combinedFormat(httpsOnly)}/${combinedFormat()}`;
const mergeableFormats = [separateFormat(httpsOnly), combinedFormat(httpsOnly), separateFormat(), combinedFormat()].join("/");
const activeUsers = new Set<string>();

export async function runYoutubeDownload(userId: string, videoId: string, signal: AbortSignal): Promise<Response> {
  if (!isValidYoutubeVideoId(videoId)) {
    throw new YoutubeImportError("Link do YouTube inválido.", "INVALID_URL", 400);
  }
  if (activeUsers.has(userId) || activeUsers.size >= 3) {
    throw new YoutubeImportError("Há downloads em andamento. Aguarde e tente novamente.", "DOWNLOAD_BUSY", 429);
  }
  activeUsers.add(userId);

  let directory: string | undefined;
  const cleanup = async () => {
    activeUsers.delete(userId);
    try {
      if (directory) await rm(directory, { recursive: true, force: true });
    } catch {
      console.error("[youtube-download] Falha ao remover o arquivo temporário.");
    }
  };

  try {
    directory = await mkdtemp(join(tmpdir(), "alilu-youtube-"));
    const binary = process.env.YOUTUBE_DOWNLOAD_BIN || (process.env.VERCEL
      ? join(process.cwd(), "build", "youtube-download", "yt-dlp")
      : "yt-dlp");
    const output = join(directory, "video.mp4");
    const args = [
      "--ignore-config", "--no-update", "--no-cache-dir", "--no-playlist", "--quiet", "--no-warnings",
      "--js-runtimes", `node:${process.execPath}`,
      "--socket-timeout", "10", "--retries", "1", "--extractor-retries", "1", "--fragment-retries", "1",
      "--abort-on-unavailable-fragments",
      "--match-filters", `!is_live & !is_upcoming & duration <= ${YOUTUBE_DOWNLOAD_MAX_MINUTES * 60}`,
      "--max-filesize", String(maxBytes),
      "--merge-output-format", "mp4",
      "--output", join(directory, "video.%(ext)s"),
      ...(ffmpegPath ? ["--ffmpeg-location", ffmpegPath] : []),
    ];
    const deadline = Date.now() + downloadTimeoutMs;
    const runDownload = (format: string) => run(binary, [
      ...args, "--format", format, "--", canonicalYoutubeUrl(videoId, "video"),
    ], { signal, timeout: Math.max(1, deadline - Date.now()), maxBuffer: 256 * 1024, windowsHide: true });

    try {
      await runDownload(ffmpegPath ? mergeableFormats : progressiveFormats).catch(async (error) => {
        if (!ffmpegPath || !/unable to download video data: HTTP Error 403|fragment .+ not found/i.test(error.stderr ?? "")) throw error;
        // A faixa separada pode ser recusada pelo CDN mesmo quando o MP4 combinado está disponível.
        return runDownload(progressiveFormats);
      });
    } catch (error) {
      const failure = error as { code?: string; killed?: boolean; stderr?: string };
      if (failure.code === "ENOENT" || failure.code === "EACCES") {
        throw new YoutubeImportError("O serviço de download está indisponível neste ambiente.", "DOWNLOAD_UNAVAILABLE", 503);
      }
      if (failure.killed && !signal.aborted) {
        throw new YoutubeImportError("O vídeo demorou demais para responder. Tente novamente.", "DOWNLOAD_TIMEOUT", 504);
      }
      if (failure.code === "ABORT_ERR" || signal.aborted) {
        throw new YoutubeImportError("Download cancelado.", "DOWNLOAD_CANCELLED", 499);
      }
      if (/sign in to confirm you.re not a bot|http error 429/i.test(failure.stderr ?? "")) {
        throw new YoutubeImportError("O YouTube bloqueou a conexão do servidor de download.", "DOWNLOAD_SERVER_RESTRICTED", 503);
      }
      if (/http error 403/i.test(failure.stderr ?? "")) {
        throw new YoutubeImportError("O YouTube recusou o envio do arquivo deste vídeo.", "DOWNLOAD_RESTRICTED", 422);
      }
      throw new YoutubeImportError("Não foi possível baixar este vídeo. Confira se ele está público e disponível.", "DOWNLOAD_FAILED", 422);
    }

    const file = await stat(output).catch(() => null);
    if (!file?.isFile() || file.size === 0 || file.size > maxBytes) {
      throw new YoutubeImportError(
        `Nenhum MP4 disponível dentro do limite de ${YOUTUBE_DOWNLOAD_MAX_MB} MB e ${YOUTUBE_DOWNLOAD_MAX_MINUTES} minutos. Lives em andamento ficam de fora.`,
        "DOWNLOAD_LIMIT",
        422,
      );
    }

    if (signal.aborted) {
      throw new YoutubeImportError("Download cancelado.", "DOWNLOAD_CANCELLED", 499);
    }
    const stream = createReadStream(output, { signal });
    stream.once("close", () => void cleanup());
    return new Response(Readable.toWeb(stream, { strategy: { highWaterMark: 1 } }) as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="youtube-${videoId}.mp4"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    await cleanup();
    throw error;
  }
}
