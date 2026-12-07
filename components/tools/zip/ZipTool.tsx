"use client";

import { useState } from "react";
import type { JSZipObject } from "jszip";
import { Button } from "@/components/ui/Button";
import { FileUploadDropzone } from "@/components/tools/pdf-shared/FileUploadDropzone";
import { trackToolUse } from "@/lib/analytics/tool-demand";
import { downloadBlob } from "@/lib/pdf/browser-download";
import { createLocalZip, openLocalZip, readLocalZipEntry, zipDownloadName, MAX_ZIP_BYTES, MAX_ZIP_FILES } from "@/lib/data-tools/zip";

export function ZipTool() {
  const [mode, setMode] = useState<"create" | "extract">("create");
  const [files, setFiles] = useState<File[]>([]);
  const [entries, setEntries] = useState<JSZipObject[]>([]);
  const [archiveName, setArchiveName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function switchMode(next: typeof mode) {
    setMode(next);
    setFiles([]);
    setEntries([]);
    setArchiveName("");
    setError("");
    setMessage("");
  }

  async function select(chosen: File[]) {
    if (busy) return;
    setError("");
    setMessage("");
    if (mode === "create") {
      const next = [...files, ...chosen];
      if (next.length > MAX_ZIP_FILES || next.reduce((sum, file) => sum + file.size, 0) > MAX_ZIP_BYTES) {
        setError("Escolha até 200 arquivos com tamanho combinado de até 50 MB.");
        return;
      }
      setFiles(next);
      return;
    }

    if (chosen.length !== 1) {
      setError("Escolha um ZIP de cada vez.");
      return;
    }
    setBusy(true);
    setEntries([]);
    setArchiveName("");
    try {
      const [archive] = chosen;
      setEntries(await openLocalZip(archive));
      setArchiveName(archive.name);
    } catch (cause) {
      setError(cause instanceof Error && /50 MB|200 entradas/.test(cause.message) ? cause.message : "Não foi possível abrir o ZIP. Verifique se o arquivo é válido e não está protegido por senha.");
    } finally {
      setBusy(false);
    }
  }

  async function generate(entry?: JSZipObject) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const blob = entry ? await readLocalZipEntry(entry) : await createLocalZip(files);
      downloadBlob(blob, entry ? zipDownloadName(entry.name) : "arquivos.zip");
      setMessage("Arquivo pronto para download.");
      void trackToolUse("zip");
    } catch (cause) {
      setError(cause instanceof Error && /50 MB/.test(cause.message) ? cause.message : "Não foi possível preparar o download.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button type="button" variant={mode === "create" ? "primary" : "secondary"} aria-pressed={mode === "create"} disabled={busy} onClick={() => switchMode("create")}>Criar ZIP</Button>
        <Button type="button" variant={mode === "extract" ? "primary" : "secondary"} aria-pressed={mode === "extract"} disabled={busy} onClick={() => switchMode("extract")}>Extrair ZIP</Button>
      </div>
      <FileUploadDropzone inputId="zip-file" title={mode === "create" ? "Arraste arquivos aqui" : "Arraste um ZIP aqui"}
        description="Os arquivos são processados neste navegador."
        limitDescription={mode === "create" ? "Até 200 arquivos e 50 MB no total." : "Até 200 entradas e 50 MB por arquivo."}
        accept={mode === "extract" ? ".zip,application/zip" : ""} multiple={mode === "create"} disabled={busy}
        buttonLabel={mode === "create" ? "Adicionar arquivos" : "Selecionar ZIP"} onFilesSelected={select} />
      {files.length > 0 && (
        <>
          <ul className="divide-y divide-zinc-200 rounded border border-zinc-200 px-3">
            {files.map((file, index) => <li className="flex items-center justify-between gap-2" key={index}>
              <span className="break-all text-sm">{file.name}</span>
              <Button type="button" variant="ghost" aria-label={`Remover ${file.name}`} disabled={busy} onClick={() => setFiles(files.filter((_, position) => position !== index))}>Remover</Button>
            </li>)}
          </ul>
          <Button type="button" disabled={busy} onClick={() => generate()}>Baixar ZIP</Button>
        </>
      )}
      {archiveName && (
        <section aria-label="Conteúdo do ZIP">
          <p className="break-all text-sm font-semibold">{archiveName}</p>
          {entries.length ? (
            <ul className="mt-2 divide-y divide-zinc-200 rounded border border-zinc-200 px-3">
              {entries.map((entry) => <li className="flex items-center justify-between gap-2" key={entry.name}>
                <span className="break-all text-sm">{entry.name}</span>
                <Button type="button" variant="ghost" disabled={busy} aria-label={`Baixar ${entry.name}`} onClick={() => generate(entry)}>Baixar</Button>
              </li>)}
            </ul>
          ) : <p className="mt-2 text-sm text-zinc-600">O ZIP não contém arquivos.</p>}
        </section>
      )}
      {(busy || message) && <p role="status" className="text-sm">{busy ? "Processando arquivos…" : message}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
