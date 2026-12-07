"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { SelectField } from "@/components/forms/SelectField";
import { TextField } from "@/components/forms/TextField";
import { FileUploadDropzone } from "@/components/tools/pdf-shared/FileUploadDropzone";
import { Button } from "@/components/ui/Button";
import { formatBytes } from "@/lib/base64/converters";
import {
  detectImageFormat, encodeImage, IMAGE_ACCEPT, IMAGE_FORMATS,
  MAX_IMAGE_BYTES, MAX_IMAGE_EDGE, validateImageDimensions, type ImageFormat,
} from "@/lib/client/image-file";
import { trackToolUse } from "@/lib/analytics/tool-demand";
import { useToolFile } from "@/lib/client/tool-file-handoff";
import { downloadBlob } from "@/lib/pdf/browser-download";

type ImageToolId = "redimensionar-imagem" | "comprimir-imagem" | "converter-imagem";
type SelectedImage = { image: HTMLImageElement; file: File; url: string };
type ImageResult = { blob: Blob; url: string; fileName: string; width: number; height: number };

const labels: Record<ImageToolId, string> = {
  "redimensionar-imagem": "Redimensionar",
  "comprimir-imagem": "Comprimir",
  "converter-imagem": "Converter",
};

export function ImageTool({ toolId }: { toolId: ImageToolId }) {
  const resize = toolId === "redimensionar-imagem";
  const compress = toolId === "comprimir-imagem";
  const [selected, setSelected] = useState<SelectedImage | null>(null);
  const [result, setResult] = useState<ImageResult | null>(null);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [lockRatio, setLockRatio] = useState(true);
  const [format, setFormat] = useState<ImageFormat>("image/webp");
  const [quality, setQuality] = useState(compress ? 75 : 90);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sourceUrl = useRef<string | null>(null);
  const resultUrl = useRef<string | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    };
  }, []);

  function clearResult() {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    setResult(null);
    setError("");
  }

  function clearSelection() {
    if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
    sourceUrl.current = null;
    setSelected(null);
    clearResult();
  }

  async function selectFiles(files: File[]) {
    if (busy) return;
    clearSelection();
    if (files.length !== 1) {
      setError("Escolha uma imagem por vez.");
      return;
    }

    const [file] = files;
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Escolha uma imagem de até 20 MB.");
      return;
    }

    setBusy(true);
    let url: string | undefined;
    try {
      const originalFormat = await detectImageFormat(file);
      if (!originalFormat) throw new Error("Escolha uma imagem JPG, PNG ou WebP.");
      url = URL.createObjectURL(new Blob([file], { type: originalFormat }));
      const image = new window.Image();
      image.src = url;
      await image.decode().catch(() => { throw new Error("A imagem está danificada ou não pôde ser aberta."); });
      validateImageDimensions(image.naturalWidth, image.naturalHeight);
      if (!mounted.current) return;

      sourceUrl.current = url;
      setSelected({ image, file, url });
      url = undefined;
      setWidth(String(image.naturalWidth));
      setHeight(String(image.naturalHeight));
      setLockRatio(true);
      setFormat(resize ? originalFormat : originalFormat === "image/webp" && !compress ? "image/png" : "image/webp");
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Não foi possível abrir a imagem.");
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (mounted.current) setBusy(false);
    }
  }

  useToolFile(toolId, selectFiles);

  function changeDimension(axis: "width" | "height", value: string, preserveRatio = lockRatio) {
    clearResult();
    const ratio = selected ? selected.image.naturalWidth / selected.image.naturalHeight : 1;
    if (axis === "width") {
      setWidth(value);
      if (preserveRatio) setHeight(value ? String(Math.max(1, Math.round(Number(value) / ratio))) : "");
    } else {
      setHeight(value);
      if (preserveRatio) setWidth(value ? String(Math.max(1, Math.round(Number(value) * ratio))) : "");
    }
  }

  async function prepareResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;

    clearResult();
    setBusy(true);
    try {
      const outputWidth = resize ? Number(width) : selected.image.naturalWidth;
      const outputHeight = resize ? Number(height) : selected.image.naturalHeight;
      const blob = await encodeImage(selected.image, outputWidth, outputHeight, format, quality / 100);
      if (!mounted.current) return;
      const url = URL.createObjectURL(blob);
      const baseName = selected.file.name.replace(/\.[^.]+$/, "") || "imagem";
      resultUrl.current = url;
      setResult({
        blob, url, width: outputWidth, height: outputHeight,
        fileName: `${baseName}-${toolId.replace("-imagem", "")}.${IMAGE_FORMATS[format].extension}`,
      });
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Não foi possível processar a imagem.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="rounded-lg bg-teal-50 p-3 text-sm text-teal-950">Processado no seu navegador. A imagem fica neste dispositivo.</p>
      {!selected ? (
        <FileUploadDropzone
          inputId="image-file"
          title="Arraste uma imagem aqui"
          description="Ou escolha um arquivo JPG, PNG ou WebP."
          limitDescription="Até 20 MB, 8.192 px por lado e 16 megapixels."
          accept={IMAGE_ACCEPT}
          buttonLabel="Selecionar imagem"
          disabled={busy}
          onFilesSelected={selectFiles}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 px-4 py-2">
            <p className="min-w-0 break-all text-sm font-medium">{selected.file.name}</p>
            <Button type="button" variant="ghost" disabled={busy} onClick={clearSelection}>Trocar imagem</Button>
          </div>
          <form className="space-y-4" onSubmit={prepareResult}>
            <fieldset className="space-y-4" disabled={busy}>
              {resize && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <TextField id="image-width" label="Largura (px)" type="number" min={1} max={MAX_IMAGE_EDGE} required value={width} onChange={(event) => changeDimension("width", event.target.value)} />
                    <TextField id="image-height" label="Altura (px)" type="number" min={1} max={MAX_IMAGE_EDGE} required value={height} onChange={(event) => changeDimension("height", event.target.value)} />
                  </div>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={lockRatio} onChange={(event) => {
                      const checked = event.target.checked;
                      setLockRatio(checked);
                      if (checked) changeDimension("width", width, true);
                    }} />
                    Manter proporção
                  </label>
                </>
              )}
              <SelectField id="image-format" label="Formato de saída" value={format}
                hint={format === "image/jpeg" ? "Áreas transparentes ganham fundo branco." : undefined}
                onChange={(event) => { clearResult(); setFormat(event.target.value as ImageFormat); }}
              >
                {Object.entries(IMAGE_FORMATS).filter(([mime]) => !compress || mime !== "image/png").map(([mime, info]) => (
                  <option key={mime} value={mime}>{info.label}</option>
                ))}
              </SelectField>
              {format !== "image/png" && !resize && (
                <label className="block text-sm font-medium text-zinc-700">
                  Qualidade ({quality}%)
                  <input type="range" min={10} max={100} value={quality} className="block min-h-11 w-full accent-teal-700"
                    onChange={(event) => { clearResult(); setQuality(Number(event.target.value)); }}
                  />
                </label>
              )}
              <Button type="submit">{labels[toolId]} e ver prévia</Button>
            </fieldset>
          </form>

          <div className="grid gap-3 sm:grid-cols-2">
            <ImagePreview label="Original" url={selected.url} width={selected.image.naturalWidth} height={selected.image.naturalHeight} bytes={selected.file.size} />
            {result && <ImagePreview label="Resultado" url={result.url} width={result.width} height={result.height} bytes={result.blob.size} />}
          </div>
          {result && (
            <div className="space-y-3" role="region" aria-label="Imagem pronta">
              {compress && (
                <p role="status" className="text-sm text-zinc-700">
                  {result.blob.size < selected.file.size
                    ? `Economia de ${formatBytes(selected.file.size - result.blob.size)}.`
                    : "O resultado ficou do mesmo tamanho ou maior. Tente uma qualidade menor ou outro formato."}
                </p>
              )}
              <Button type="button" onClick={() => { downloadBlob(result.blob, result.fileName); void trackToolUse(toolId); }}>Baixar imagem</Button>
            </div>
          )}
        </>
      )}
      {busy && <p role="status" className="text-sm text-zinc-700">Processando imagem…</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
  );
}

function ImagePreview({ label, url, width, height, bytes }: { label: string; url: string; width: number; height: number; bytes: number }) {
  return (
    <figure className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
      <div className="flex h-48 items-center justify-center bg-zinc-100">
        <Image src={url} alt={`Prévia da imagem — ${label.toLowerCase()}`} width={width} height={height} unoptimized
          className="h-full w-full object-contain" />
      </div>
      <figcaption className="p-3 text-sm font-medium text-zinc-700">
        {label} · {width} × {height} px · {formatBytes(bytes)}
      </figcaption>
    </figure>
  );
}
