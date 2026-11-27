// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { downloadYoutubeVideo } from "@/lib/youtube-import/backend/download-service";

const endpoint = "https://downloads.example.org/download";
const token = "example-worker-secret-longer-than-32-characters";
const videoId = "7URQqxnTVfM";

beforeEach(() => {
  vi.stubEnv("YOUTUBE_DOWNLOAD_WORKER_URL", endpoint);
  vi.stubEnv("YOUTUBE_DOWNLOAD_WORKER_TOKEN", token);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("encaminha apenas o ID do vídeo e a chave do usuário ao servidor dedicado, com MP4 em streaming", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response("mp4", {
    headers: { "Content-Type": "video/mp4", "X-Internal": "private" },
  }));
  vi.stubGlobal("fetch", fetchMock);

  const result = await downloadYoutubeVideo("user-1", videoId, new AbortController().signal);
  const [url, options] = fetchMock.mock.calls[0];
  expect(url.href).toBe(endpoint);
  expect(options.headers.Authorization).toBe(`Bearer ${token}`);
  expect(options.redirect).toBe("error");
  expect(JSON.parse(options.body)).toEqual({ videoId, userKey: expect.stringMatching(/^[a-f0-9]{64}$/) });
  expect(result.headers.get("Content-Disposition")).toContain(`youtube-${videoId}.mp4`);
  expect(result.headers.get("X-Internal")).toBeNull();
  expect(await result.text()).toBe("mp4");
});

it("preserva o diagnóstico do servidor dedicado e exige HTTPS para um endereço remoto", async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json({
    error: "Conexão bloqueada.",
    code: "DOWNLOAD_SERVER_RESTRICTED",
  }, { status: 503 }));
  vi.stubGlobal("fetch", fetchMock);
  const signal = new AbortController().signal;

  await expect(downloadYoutubeVideo("user-1", videoId, signal)).rejects.toMatchObject({
    code: "DOWNLOAD_SERVER_RESTRICTED",
    httpStatus: 503,
  });
  vi.stubEnv("YOUTUBE_DOWNLOAD_WORKER_URL", "http://downloads.example.org/download");
  await expect(downloadYoutubeVideo("user-1", videoId, signal)).rejects.toMatchObject({ code: "DOWNLOAD_UNAVAILABLE" });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
