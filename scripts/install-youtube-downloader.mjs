import { createHash } from "node:crypto";
import { chmod, mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Release oficial com yt-dlp-ejs incluído. Atualize a versão e os hashes juntos.
const version = "2026.11.23";
const releases = {
  x64: ["yt-dlp_linux", "249ddb058234276bc449b9cd9492aad9f133bda5923c61a9e39983ae114ef17d"],
  arm64: ["yt-dlp_linux_aarch64", "fb847a2e4a9ddc8cf5fcfb4bb7f42ba8969ecf72068def0278074f9d300bd13c"],
};

const remoteWorker = process.env.YOUTUBE_DOWNLOAD_WORKER_URL && process.env.YOUTUBE_DOWNLOAD_WORKER_TOKEN;
if (process.env.VERCEL && !remoteWorker && process.env.YOUTUBE_DOWNLOAD_INSTALL !== "false" && !process.env.YOUTUBE_DOWNLOAD_BIN) {
  const release = releases[process.arch];
  if (process.platform !== "linux" || !release) throw new Error("Plataforma sem um binário de yt-dlp configurado.");

  const [asset, expectedHash] = release;
  const response = await fetch(`https://github.com/yt-dlp/yt-dlp/releases/download/${version}/${asset}`, {
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(`Falha ao baixar yt-dlp (HTTP ${response.status}).`);
  const binary = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(binary).digest("hex") !== expectedHash) {
    throw new Error("A verificação de integridade do yt-dlp falhou.");
  }

  const directory = join(process.cwd(), "build", "youtube-download");
  const temporary = join(directory, "yt-dlp.tmp");
  await mkdir(directory, { recursive: true });
  await writeFile(temporary, binary);
  await chmod(temporary, 0o755);
  await rename(temporary, join(directory, "yt-dlp"));
  console.log(`yt-dlp ${version} instalado para o download de vídeos.`);
}
