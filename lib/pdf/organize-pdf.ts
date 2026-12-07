import { loadPdfDocument, PdfMergeError } from "./merge-pdfs";

export const MAX_ORGANIZED_PAGES = 100;

export type OrganizedPage = { page: number; rotation: number };

export async function organizePdf(file: File, pages: OrganizedPage[]): Promise<Uint8Array> {
  const source = await loadPdfDocument(file);
  const count = source.getPageCount();
  if (!pages.length || pages.length > MAX_ORGANIZED_PAGES || pages.some(({ page, rotation }) =>
    !Number.isInteger(page) || page < 1 || page > count || ![0, 90, 180, 270].includes(rotation)
  )) {
    throw new PdfMergeError("generation-failed", "A ordem contém uma página inválida ou excede o limite de 100 páginas.");
  }

  const { PDFDocument, degrees } = await import("pdf-lib");
  const output = await PDFDocument.create({ updateMetadata: false });
  const unique = [...new Set(pages.map(({ page }) => page))];
  const copies = await output.copyPages(source, unique.map((page) => page - 1));
  const firstCopies = new Map(unique.map((page, index) => [page, copies[index]]));

  for (const { page, rotation } of pages) {
    const copy = firstCopies.get(page) ?? (await output.copyPages(source, [page - 1]))[0];
    firstCopies.delete(page);
    copy.setRotation(degrees((copy.getRotation().angle + rotation) % 360));
    output.addPage(copy);
  }
  return output.save({ addDefaultPage: false, useObjectStreams: true });
}
