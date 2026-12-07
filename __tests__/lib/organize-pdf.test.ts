import { PDFDocument, degrees } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { organizePdf } from "@/lib/pdf/organize-pdf";

describe("organizePdf", () => {
  it("reorders, removes and duplicates pages with independent rotation", async () => {
    const source = await PDFDocument.create();
    source.addPage([200, 300]);
    source.addPage([300, 300]);
    source.addPage([400, 300]).setRotation(degrees(90));
    const file = new File([new Uint8Array(await source.save())], "teste.pdf", { type: "application/pdf" });

    const bytes = await organizePdf(file, [
      { page: 3, rotation: 180 },
      { page: 1, rotation: 0 },
      { page: 3, rotation: 0 },
    ]);
    const output = await PDFDocument.load(bytes);
    expect(output.getPages().map((page) => [page.getWidth(), page.getRotation().angle])).toEqual([
      [400, 270], [200, 0], [400, 90],
    ]);
  });
});
