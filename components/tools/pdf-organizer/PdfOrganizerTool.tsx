"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Copy, GripVertical, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FileUploadDropzone } from "@/components/tools/pdf-shared/FileUploadDropzone";
import { PdfFileSummary } from "@/components/tools/pdf-shared/PdfFileSummary";
import { trackToolUse } from "@/lib/analytics/tool-demand";
import { useToolFile } from "@/lib/client/tool-file-handoff";
import { downloadPdf } from "@/lib/pdf/browser-download";
import { inspectPdfFile } from "@/lib/pdf/merge-pdfs";
import { MAX_ORGANIZED_PAGES, organizePdf, type OrganizedPage } from "@/lib/pdf/organize-pdf";
import { MAX_PDF_TO_JPG_PAGES, renderPdfToJpegs } from "@/lib/pdf/pdf-to-jpg";

type PageCard = OrganizedPage & { id: number };

export function PdfOrganizerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageCard[]>([]);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const urls = useRef<string[]>([]);
  const mounted = useRef(false);
  const nextId = useRef(1);
  const dragId = useRef<number | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function reset() {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current = [];
    setThumbnails([]);
    setPages([]);
    setFile(null);
    setError("");
    setMessage("");
  }

  async function selectFiles(files: File[]) {
    if (busy) return;
    reset();
    if (files.length !== 1) {
      setError("Escolha um PDF por vez.");
      return;
    }
    const [source] = files;
    setBusy(true);
    setMessage("Preparando páginas…");
    try {
      const result = await inspectPdfFile(source);
      if (!mounted.current) return;
      if (!result.ok) {
        setError("Não foi possível abrir o PDF. Verifique se o arquivo é válido, está desbloqueado e tem até 50 MB.");
        return;
      }
      if (result.pageCount > MAX_PDF_TO_JPG_PAGES) {
        setError(`O PDF original pode ter até ${MAX_PDF_TO_JPG_PAGES} páginas.`);
        return;
      }

      const initial = Array.from({ length: result.pageCount }, (_, index) => ({
        id: nextId.current++, page: index + 1, rotation: 0,
      }));
      setFile(source);
      setPages(initial);
      try {
        const images = await renderPdfToJpegs(source, initial.map(({ page }) => page), 0.65, { maxEdge: 240 });
        if (!mounted.current) return;
        urls.current = images.map(({ blob }) => URL.createObjectURL(blob));
        setThumbnails(urls.current);
      } catch {
        if (mounted.current) setError("As miniaturas não ficaram disponíveis. Você pode organizar pelo número das páginas.");
      }
    } catch {
      if (mounted.current) setError("Não foi possível ler o PDF.");
    } finally {
      if (mounted.current) {
        setBusy(false);
        setMessage("");
      }
    }
  }

  useToolFile("organizar-pdf", selectFiles);

  function move(id: number, to: number) {
    const from = pages.findIndex((page) => page.id === id);
    if (from < 0 || to < 0 || to >= pages.length || from === to || busy) return;
    const next = [...pages];
    const [page] = next.splice(from, 1);
    next.splice(to, 0, page);
    setPages(next);
    setMessage(`Página ${page.page} movida para a posição ${to + 1}.`);
  }

  async function download() {
    if (!file || busy) return;
    setError("");
    setMessage("Montando PDF…");
    setBusy(true);
    try {
      const bytes = await organizePdf(file, pages);
      if (!mounted.current) return;
      downloadPdf(bytes, `${file.name.replace(/\.pdf$/i, "") || "documento"}-organizado.pdf`);
      setMessage("PDF organizado pronto para download.");
      void trackToolUse("organizar-pdf");
    } catch {
      if (mounted.current) {
        setError("Não foi possível gerar o PDF organizado.");
        setMessage("");
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-teal-50 p-3 text-sm text-teal-950">Seu documento é processado no próprio navegador.</p>
      {file ? (
        <>
          <PdfFileSummary file={file} pageCount={pages.length} disabled={busy} onClear={reset} />
          <p className="text-sm text-zinc-600">Arraste as páginas ou use as setas para mudar a ordem.</p>
          <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-label="Ordem das páginas do PDF">
            {pages.map((entry, index) => (
              <li key={entry.id} className="min-w-0 rounded-lg border border-zinc-200 bg-white p-2"
                onDragOver={(event) => { if (dragId.current !== null) event.preventDefault(); }}
                onDrop={(event) => {
                  if (dragId.current === null) return;
                  event.preventDefault();
                  move(dragId.current, index);
                  dragId.current = null;
                }}
              >
                <div draggable={!busy} onDragStart={(event) => {
                  dragId.current = entry.id;
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(entry.id));
                }} onDragEnd={() => { dragId.current = null; }}
                  className="flex cursor-grab items-center justify-between gap-1 px-1 py-2 text-xs font-semibold text-zinc-700">
                  <span>{index + 1}. Página {entry.page}</span><GripVertical size={16} aria-hidden />
                </div>
                <div className="grid aspect-square place-items-center overflow-hidden rounded bg-zinc-100">
                  {thumbnails[entry.page - 1] ? <Image unoptimized draggable={false} src={thumbnails[entry.page - 1]} width={160} height={160}
                    alt={`Miniatura da página ${entry.page}`} className="size-4/5 object-contain"
                    style={{ transform: `rotate(${entry.rotation}deg)` }} /> : <span className="text-xs text-zinc-500">{entry.rotation}°</span>}
                </div>
                <div className="flex flex-wrap justify-center">
                  <PageAction label={`Mover página ${index + 1} para trás`} disabled={busy || index === 0} onClick={() => move(entry.id, index - 1)}><ArrowLeft size={16} /></PageAction>
                  <PageAction label={`Mover página ${index + 1} para frente`} disabled={busy || index === pages.length - 1} onClick={() => move(entry.id, index + 1)}><ArrowRight size={16} /></PageAction>
                  <PageAction label={`Girar página ${index + 1}`} disabled={busy} onClick={() => {
                    setPages(pages.map((page) => page.id === entry.id ? { ...page, rotation: (page.rotation + 90) % 360 } : page));
                    setMessage(`Página ${index + 1} girada em 90 graus.`);
                  }}><RotateCw size={16} /></PageAction>
                  <PageAction label={`Duplicar página ${index + 1}`} disabled={busy || pages.length >= MAX_ORGANIZED_PAGES} onClick={() => {
                    const duplicate = { ...entry, id: nextId.current++ };
                    setPages([...pages.slice(0, index + 1), duplicate, ...pages.slice(index + 1)]);
                    setMessage(`Página ${index + 1} duplicada.`);
                  }}><Copy size={16} /></PageAction>
                  <PageAction label={`Excluir página ${index + 1}`} disabled={busy || pages.length === 1} onClick={() => {
                    setPages(pages.filter(({ id }) => id !== entry.id));
                    setMessage(`Página ${index + 1} excluída.`);
                  }}><Trash2 size={16} /></PageAction>
                </div>
              </li>
            ))}
          </ol>
          <Button type="button" disabled={busy} onClick={download}>Baixar PDF organizado</Button>
        </>
      ) : (
        <FileUploadDropzone inputId="organizer-file" title="Arraste um PDF aqui"
          description="Escolha um documento para reorganizar as páginas." limitDescription="Até 50 MB e 50 páginas no arquivo original."
          accept="application/pdf,.pdf" buttonLabel="Selecionar PDF" disabled={busy} onFilesSelected={selectFiles} />
      )}
      <p role="status" className={message ? "text-sm text-zinc-700" : "sr-only"}>{message}</p>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
  );
}

function PageAction({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className="grid size-11 place-items-center rounded text-brand-primary hover:bg-brand-primary-soft focus-visible:outline-2 focus-visible:outline-brand-primary disabled:opacity-35">
      {children}
    </button>
  );
}
