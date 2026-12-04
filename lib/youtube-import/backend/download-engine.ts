import { execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
import { isYoutubeSection, YOUTUBE_DOWNLOAD_MAX_MB, YOUTUBE_DOWNLOAD_MAX_MINUTES, youtubeSectionHeader, youtubeSectionValue, type YoutubeSection } from "../download";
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

export async function runYoutubeDownload(userId: string, videoId: string, signal: AbortSignal, section?: YoutubeSection): Promise<Response> {
  if (!isValidYoutubeVideoId(videoId)) {
    throw new YoutubeImportError("Link do YouTube inválido.", "INVALID_URL", 400);
  }
  if (section && (!isYoutubeSection(section) || !ffmpegPath)) {
    throw new YoutubeImportError("O servidor não pode processar este trecho.", "SECTION_UNAVAILABLE", 503);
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
    const sectionSeconds = section ? section.end - section.start : 0;
    const videoKbps = section ? Math.min(1800, Math.floor((maxBytes * 0.9 * 8) / (1000 * sectionSeconds)) - 96) : 0;
    const args = [
      "--ignore-config", "--no-update", "--no-cache-dir", "--no-playlist", "--quiet", "--no-warnings",
      "--js-runtimes", `node:${process.execPath}`,
      "--socket-timeout", "10", "--retries", "1", "--extractor-retries", "1", "--fragment-retries", "1",
      "--abort-on-unavailable-fragments",
      "--match-filters", section ? "!is_live & !is_upcoming" : `!is_live & !is_upcoming & duration <= ${YOUTUBE_DOWNLOAD_MAX_MINUTES * 60}`,
      "--max-filesize", String(maxBytes),
      "--merge-output-format", "mp4",
      "--output", join(directory, "video.%(ext)s"),
      ...(ffmpegPath ? ["--ffmpeg-location", ffmpegPath] : []),
      ...(section ? [
        "--download-sections", `*${section.start}-${section.end}`,
        "--force-keyframes-at-cuts",
        "--downloader-args", `ffmpeg_o:-c:v libx264 -preset ultrafast -pix_fmt yuv420p -b:v ${videoKbps}k -maxrate ${videoKbps}k -bufsize ${videoKbps * 2}k -c:a aac -b:a 96k -threads 2`,
      ] : []),
    ];
    const deadline = Date.now() + (section ? 165_000 : downloadTimeoutMs);
    const runDownload = (format: string) => run(binary, [
      ...args, "--format", format, "--", canonicalYoutubeUrl(videoId, "video"),
    ], { signal, timeout: Math.max(1, deadline - Date.now()), maxBuffer: 256 * 1024, windowsHide: true });

    try {
      const format = section ? `b${videoFormat}[height<=480]${httpsOnly}/bv${videoFormat}[height<=480]${httpsOnly}+ba[ext=m4a]${httpsOnly}` : ffmpegPath ? mergeableFormats : progressiveFormats;
      await runDownload(format).catch(async (error) => {
        if (section) throw error;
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
    if (section) {
      const { stdout } = await run(ffprobeStatic.path, ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", output], {
        signal, timeout: 10_000, maxBuffer: 8192, windowsHide: true,
      });
      const duration = Number(stdout.trim());
      if (!Number.isFinite(duration) || duration <= 0 || Math.abs(duration - sectionSeconds) > 2) {
        throw new YoutubeImportError("O servidor devolveu um trecho incompleto. Confira se o vídeo de origem mudou.", "SECTION_INCOMPLETE", 422);
      }
    }
    const stream = createReadStream(output, { signal });
    stream.once("close", () => void cleanup());
    return new Response(Readable.toWeb(stream, { strategy: { highWaterMark: 1 } }) as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="youtube-${videoId}.mp4"`,
        "Cache-Control": "private, no-store",
        ...(section ? { [youtubeSectionHeader]: youtubeSectionValue(section) } : {}),
      },
    });
  } catch (error) {
    await cleanup();
    throw error;
  }
}
