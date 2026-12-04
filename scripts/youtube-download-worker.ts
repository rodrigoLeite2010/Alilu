import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { runYoutubeDownload } from "../lib/youtube-import/backend/download-engine";
import { YoutubeImportError } from "../lib/youtube-import/backend/errors";
import { isValidYoutubeVideoId } from "../lib/youtube-import/url";
import { isYoutubeSection, youtubeSectionHeader, youtubeSectionValue } from "../lib/youtube-import/download";

const token = process.env.YOUTUBE_DOWNLOAD_WORKER_TOKEN;
if (!token || token.length < 32) throw new Error("Defina YOUTUBE_DOWNLOAD_WORKER_TOKEN com um segredo de pelo menos 32 caracteres.");

const sha256 = (value: string) => createHash("sha256").update(value).digest();
const authorization = sha256(`Bearer ${token}`);
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || "8080");

function sendError(response: ServerResponse, status: number, error: string, code: string) {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify({ error, code }));
}

const server = createServer({ requestTimeout: 10_000 }, async (request, response) => {
  if (request.method !== "POST" || request.url !== "/download") {
    return sendError(response, 404, "Rota inválida.", "NOT_FOUND");
  }
  if (!timingSafeEqual(sha256(request.headers.authorization ?? ""), authorization)) {
    return sendError(response, 401, "Credencial inválida.", "UNAUTHENTICATED");
  }

  const controller = new AbortController();
  response.once("close", () => { if (!response.writableFinished) controller.abort(); });
  try {
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length;
      if (bytes > 1024) {
        response.setHeader("Connection", "close");
        return sendError(response, 413, "Requisição muito grande.", "TOO_LARGE");
      }
      chunks.push(chunk);
    }
    let body: { videoId?: unknown; userKey?: unknown; section?: unknown } | null = null;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      // O mesmo erro é usado para JSON inválido e campos ausentes.
    }
    if (!isValidYoutubeVideoId(body?.videoId) || typeof body?.userKey !== "string" || !/^[a-f0-9]{64}$/.test(body.userKey)) {
      return sendError(response, 400, "Requisição inválida.", "INVALID_REQUEST");
    }
    const section = body.section;
    if (section !== undefined && !isYoutubeSection(section)) {
      return sendError(response, 400, "Trecho inválido.", "INVALID_SECTION");
    }
    if (section) response.setHeader(youtubeSectionHeader, youtubeSectionValue(section));
    const file = await runYoutubeDownload(body.userKey, body.videoId, controller.signal, section);
    if (!file.body) throw new Error("O serviço de download não retornou o arquivo.");
    response.writeHead(file.status, Object.fromEntries(file.headers));
    await pipeline(Readable.fromWeb(file.body as ReadableStream<Uint8Array>), response);
  } catch (error) {
    if (controller.signal.aborted || response.destroyed) return;
    if (response.headersSent) {
      response.destroy();
    } else if (error instanceof YoutubeImportError) {
      sendError(response, error.httpStatus, error.message, error.code);
    } else {
      console.error("[youtube-download-worker] Erro ao processar o MP4.", error);
      sendError(response, 503, "O servidor de download encontrou um erro.", "DOWNLOAD_UNAVAILABLE");
    }
  }
});

server.listen(port, host, () => console.log(`Servidor de download na porta ${port}.`));
