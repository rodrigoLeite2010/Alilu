"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import Link from "next/link";
import { FileInput } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FileUploadDropzone } from "@/components/tools/pdf-shared/FileUploadDropzone";
import { getToolsByIds } from "@/data/tools";
import { detectImageFormat, IMAGE_ACCEPT, MAX_IMAGE_BYTES } from "@/lib/client/image-file";
import { forwardToolFile } from "@/lib/client/tool-file-handoff";
import { hasPdfHeader, MAX_PDF_FILE_SIZE_BYTES } from "@/lib/pdf/merge-pdfs";
import { MAX_CSV_BYTES } from "@/lib/data-tools/csv";

const actions = {
  pdf: getToolsByIds(["organizar-pdf", "comprimir-pdf", "dividir-pdf", "editar-pdf"]),
  image: getToolsByIds(["redimensionar-imagem", "comprimir-imagem", "converter-imagem"]),
  csv: getToolsByIds(["analisar-csv"]),
};

const fileLimits = {
  pdf: { bytes: MAX_PDF_FILE_SIZE_BYTES, message: "O PDF excede o limite de 50 MB." },
  image: { bytes: MAX_IMAGE_BYTES, message: "A imagem excede o limite de 20 MB." },
  csv: { bytes: MAX_CSV_BYTES, message: "O CSV excede o limite de 10 MB." },
};

export function HomeFileActions({ mobile = false }: { mobile?: boolean }) {
  const id = useId();
  const request = useRef(0);
  const [selection, setSelection] = useState<{ file: File; kind: keyof typeof actions } | null>(null);
  const [message, setMessage] = useState("");

  async function selectFiles(files: File[]) {
    const currentRequest = ++request.current;
    setSelection(null);
    if (files.length !== 1) {
      setMessage("Escolha um arquivo por vez.");
      return;
    }

    const [file] = files;
    setMessage("Verificando o arquivo…");
    try {
      const isCsv = file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv";
      const isPdf = await hasPdfHeader(file);
      const imageFormat = isPdf ? null : await detectImageFormat(file);
      const kind = isPdf ? "pdf" : imageFormat ? "image" : isCsv ? "csv" : null;
      if (currentRequest !== request.current) return;
      if (!kind) {
        setMessage("Formato não reconhecido. Escolha um PDF, CSV ou uma imagem JPG, PNG ou WebP.");
        return;
      }
      if (file.size > fileLimits[kind].bytes) {
        setMessage(fileLimits[kind].message);
        return;
      }

      setSelection({ file, kind });
      setMessage("");
    } catch {
      if (currentRequest === request.current) setMessage("Não foi possível ler o arquivo. Tente selecioná-lo novamente.");
    }
  }

  const selectPastedFiles = useEffectEvent(selectFiles);

  useEffect(() => {
    function pasteFile(event: ClipboardEvent) {
      if (window.matchMedia("(width < 48rem)").matches !== mobile || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]")) return;
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      void selectPastedFiles(files);
    }

    window.addEventListener("paste", pasteFile);
    return () => window.removeEventListener("paste", pasteFile);
  }, [mobile]);

  return (
    <section aria-label="Abrir arquivo" className="max-w-xl space-y-3">
      <FileUploadDropzone
        inputId={id}
        title="Comece com um arquivo"
        description={mobile ? "Escolha um arquivo para ver o que você pode fazer." : "Arraste ou cole um arquivo para ver as ferramentas compatíveis."}
        limitDescription="PDF, CSV, JPG, PNG e WebP. Processamento no navegador."
        accept={`application/pdf,.pdf,text/csv,.csv,${IMAGE_ACCEPT}`}
        buttonLabel={selection ? "Escolher outro arquivo" : "Abrir arquivo"}
        onFilesSelected={selectFiles}
      />
      <div role="status" aria-live="polite" className={message ? "text-sm text-zinc-700" : "sr-only"}>
        {message || (selection ? "Ferramentas compatíveis disponíveis." : "")}
      </div>
      {selection && (
        <div className="space-y-3 rounded-lg border border-brand-primary/15 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 break-all text-sm font-semibold">{selection.file.name}</p>
            <Button type="button" variant="ghost" onClick={() => setSelection(null)}>Limpar</Button>
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Ferramentas compatíveis">
            {actions[selection.kind].map((tool) => (
              <li key={tool.id}>
                <Link
                  href={`/utilitarios/${tool.category}/${tool.slug}`}
                  onNavigate={() => forwardToolFile(tool.id, selection.file)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-brand-primary-soft px-3 text-sm font-semibold text-brand-primary-dark hover:underline"
                >
                  <FileInput className="size-4" aria-hidden />
                  {tool.shortName}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
