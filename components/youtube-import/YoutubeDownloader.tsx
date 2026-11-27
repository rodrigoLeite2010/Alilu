"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { YOUTUBE_DOWNLOAD_BATCH_LIMIT, YOUTUBE_DOWNLOAD_MAX_MB, YOUTUBE_DOWNLOAD_MAX_MINUTES } from "@/lib/youtube-import/download";
import { parseYoutubeUrl } from "@/lib/youtube-import/url";

type DownloadItem = {
  label: string;
  videoId?: string;
  status: "queued" | "loading" | "ready" | "error";
  message?: string;
  code?: string;
  fileUrl?: string;
};

export function YoutubeDownloader() {
  const [links, setLinks] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [items, setItems] = useState<DownloadItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const fileUrls = useRef(new Set<string>());

  useEffect(() => {
    const urls = fileUrls.current;
    return () => {
      request.current?.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  async function prepareDownloads(entries: DownloadItem[], indices: number[]) {
    if (request.current || !authorized) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);

    function update(index: number, item: DownloadItem) {
      setItems((current) => current.map((entry, position) => position === index ? item : entry));
    }

    try {
      for (const index of indices) {
        if (controller.signal.aborted) break;
        const item = entries[index];
        update(index, { ...item, status: "loading", message: undefined, code: undefined });
        try {
          const response = await fetch("/api/videos/youtube-import/download", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: item.label, authorized }),
            signal: controller.signal,
          });
          if (!response.ok) {
            const data = await response.json().catch(() => null);
            update(index, {
              ...item,
              status: "error",
              message: typeof data?.error === "string" ? data.error : "Não foi possível preparar o vídeo. Tente novamente.",
              code: typeof data?.code === "string" ? data.code : undefined,
            });
            continue;
          }
          if (response.headers.get("Content-Type")?.split(";")[0] !== "video/mp4") {
            throw new Error("O servidor não devolveu um arquivo MP4.");
          }
          const file = await response.blob();
          if (controller.signal.aborted) break;
          const fileUrl = URL.createObjectURL(file);
          fileUrls.current.add(fileUrl);
          update(index, { ...item, status: "ready", fileUrl, code: undefined, message: undefined });
        } catch (failure) {
          if (controller.signal.aborted) break;
          update(index, { ...item, status: "error", code: undefined, message: failure instanceof Error ? failure.message : "Falha no download." });
        }
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current || !authorized || !links.trim()) return;
    setError("");

    const unique = new Map<string, DownloadItem>();
    for (const link of links.trim().split(/\s+/)) {
      const parsed = parseYoutubeUrl(link);
      const key = parsed.ok ? `video:${parsed.videoId}` : `invalid:${link}`;
      if (unique.has(key)) continue;
      unique.set(key, parsed.ok
        ? { label: parsed.normalizedUrl, videoId: parsed.videoId, status: "queued" }
        : { label: link, status: "error", message: parsed.message });
    }
    if (unique.size > YOUTUBE_DOWNLOAD_BATCH_LIMIT) {
      setError(`Cole até ${YOUTUBE_DOWNLOAD_BATCH_LIMIT} links diferentes por vez.`);
      return;
    }

    fileUrls.current.forEach((url) => URL.revokeObjectURL(url));
    fileUrls.current.clear();
    const entries = [...unique.values()];
    setItems(entries);
    void prepareDownloads(entries, entries.flatMap((item, index) => item.videoId ? [index] : []));
  }

  return (
    <section aria-labelledby="youtube-download-title" className="space-y-4 rounded-lg border border-teal-200 bg-teal-50/40 p-4 sm:p-6">
      <h2 id="youtube-download-title" className="text-lg font-semibold text-zinc-900">Baixar vídeos do YouTube</h2>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="youtube-download-links" className="block text-sm font-medium text-zinc-900">Links dos vídeos</label>
          <p id="youtube-download-help" className="mt-1 text-sm text-zinc-600">
            Cole até {YOUTUBE_DOWNLOAD_BATCH_LIMIT} links, um por linha. MP4 com áudio em até 720p, {YOUTUBE_DOWNLOAD_MAX_MB} MB e {YOUTUBE_DOWNLOAD_MAX_MINUTES} minutos por vídeo.
          </p>
          <textarea
            id="youtube-download-links"
            aria-describedby="youtube-download-help"
            rows={4}
            maxLength={YOUTUBE_DOWNLOAD_BATCH_LIMIT * 2049}
            value={links}
            onChange={(event) => { setLinks(event.target.value); setError(""); }}
            disabled={busy}
            placeholder="https://www.youtube.com/watch?v=…"
            className="mt-2 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 focus-visible:outline-2 focus-visible:outline-teal-700"
          />
        </div>
        <label className="flex items-start gap-2 text-sm text-zinc-800">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-teal-700" checked={authorized} disabled={busy} onChange={(event) => setAuthorized(event.target.checked)} />
          Tenho autorização para baixar estes vídeos.
        </label>
        <Button type="submit" disabled={busy || !authorized || !links.trim()} className="w-full disabled:opacity-60 sm:w-auto">
          {busy ? "Preparando vídeos…" : "Preparar downloads"}
        </Button>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      </form>
      {items.length > 0 && (
        <ul aria-label="Resultados dos downloads" className="space-y-2">
          {items.map((item, index) => (
            <li key={item.label} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 bg-white p-3">
              <div className="min-w-0">
                <p className="break-all text-sm font-medium text-zinc-900">{item.label}</p>
                <p className={item.status === "error" ? "text-sm text-red-800" : "text-sm text-zinc-600"} role="status">
                  {item.message ?? { queued: "Na fila", loading: "Preparando…", ready: "Pronto para baixar", error: "Falha no download" }[item.status]}
                </p>
                {item.code === "DOWNLOAD_SERVER_RESTRICTED" && (
                  <p className="mt-1 text-sm text-zinc-600">
                    Para vídeos do seu canal, use a opção de download do{" "}
                    <a href="https://studio.youtube.com/" target="_blank" rel="noreferrer" className="font-medium text-teal-800 underline">YouTube Studio</a>.
                  </p>
                )}
              </div>
              {item.fileUrl && (
                <a href={item.fileUrl} download={`youtube-${item.videoId}.mp4`} className="inline-flex min-h-11 items-center rounded-md border border-teal-200 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-50">
                  Baixar MP4
                </a>
              )}
              {item.status === "error" && item.videoId && (
                <Button type="button" variant="secondary" disabled={busy || !authorized} className="disabled:opacity-60" onClick={() => void prepareDownloads(items, [index])}>
                  Tentar novamente
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
