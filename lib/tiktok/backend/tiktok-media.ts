import "server-only";
import { probeRemoteVideo } from "@/lib/facebook/backend/facebook-media";
import { TikTokPublishValidationError } from "@/lib/tiktok/backend/tiktok-errors";
import { validateTikTokVideoSpecs, type TikTokVideoProbe } from "@/lib/tiktok/tiktok-rules";

/**
 * Mídia para o TikTok. Reaproveita o MESMO arquivo já salvo no Vercel Blob
 * para o Instagram/Facebook (nenhuma cópia, conversão ou novo upload ao
 * Blob). O vídeo só sai do Blob direto para o TikTok:
 *   - PULL_FROM_URL: o TikTok baixa da URL (prefixo verificado no portal);
 *   - FILE_UPLOAD: o servidor lê o Blob em partes (HTTP Range) e envia cada
 *     parte ao upload_url do TikTok — nunca o arquivo inteiro na memória.
 * Segurança (SSRF): só lê URLs do PRÓPRIO Blob do Alilu, gravadas no banco
 * pelo fluxo de upload autenticado — nunca uma URL vinda do navegador.
 */

const BLOB_HOST_SUFFIX = ".blob.vercel-storage.com";

export function isAliluBlobUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname.endsWith(BLOB_HOST_SUFFIX) && !parsed.username && !parsed.password && !parsed.port;
  } catch {
    return false;
  }
}

export interface TikTokVideoFacts {
  probe: TikTokVideoProbe | null;
  sizeBytes: number;
  contentType: string;
}

/** HEAD no Blob: tamanho e tipo reais (sem baixar o vídeo). */
export async function headBlobVideo(url: string): Promise<{ sizeBytes: number | null; contentType: string | null }> {
  if (!isAliluBlobUrl(url)) throw new TikTokPublishValidationError("O vídeo não está no armazenamento do Alilu.", "media");
  const response = await fetch(url, { method: "HEAD", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new TikTokPublishValidationError("O arquivo do vídeo não foi encontrado no armazenamento do Alilu.", "media");
  const length = Number(response.headers.get("content-length"));
  return { sizeBytes: Number.isFinite(length) && length > 0 ? length : null, contentType: response.headers.get("content-type") };
}

/**
 * Valida o vídeo antes da publicação (ffprobe só lê cabeçalhos/índice).
 * Incompatível → erro permanente e claro; nada é enviado ao TikTok.
 */
export async function inspectTikTokVideo(
  video: { storageUrl: string; fileSizeBytes: number | null; width: number | null; height: number | null; durationSeconds: number | null },
  maxDurationSeconds: number | null,
): Promise<TikTokVideoFacts> {
  const head = await headBlobVideo(video.storageUrl);
  const sizeBytes = head.sizeBytes ?? video.fileSizeBytes;
  if (!sizeBytes) throw new TikTokPublishValidationError("Não foi possível medir o tamanho do vídeo.", "media");
  const contentType = /quicktime/i.test(head.contentType ?? "") ? "video/quicktime" : /webm/i.test(head.contentType ?? "") ? "video/webm" : "video/mp4";
  const probe = await probeRemoteVideo(video.storageUrl);
  const facts: Partial<TikTokVideoProbe> = probe ?? { width: video.width, height: video.height, durationSeconds: video.durationSeconds, hasVideo: true };
  const problem = validateTikTokVideoSpecs({ ...facts, sizeBytes }, maxDurationSeconds);
  if (problem) throw new TikTokPublishValidationError(problem, "media");
  return { probe, sizeBytes, contentType };
}

/** Lê UMA parte do vídeo no Blob (HTTP Range), conferindo o tamanho recebido. */
export async function readBlobRange(url: string, start: number, end: number, timeoutMs = 60_000): Promise<Uint8Array> {
  if (!isAliluBlobUrl(url)) throw new TikTokPublishValidationError("O vídeo não está no armazenamento do Alilu.", "media");
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    headers: { Range: `bytes=${start}-${end}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const expected = end - start + 1;
  if (response.status !== 206 && !(response.status === 200 && start === 0)) {
    throw new TikTokPublishValidationError("Não foi possível ler o vídeo no armazenamento do Alilu.", "transfer", "transient");
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  const slice = response.status === 200 ? buffer.subarray(start, end + 1) : buffer;
  if (slice.byteLength !== expected) {
    throw new TikTokPublishValidationError("A leitura do vídeo veio incompleta. Uma nova tentativa será feita.", "transfer", "transient");
  }
  return slice;
}
