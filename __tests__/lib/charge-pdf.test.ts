import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { buildQuoteView } from "@/lib/quote/build-quote";
import { buildChargePdf, chargeTotalCents, formatChargeTotals } from "@/lib/quote/charge-pdf";

describe("commercial charge PDF", () => {
  it("sums rounded line amounts and exports a multipage document", async () => {
    const items = Array.from({ length: 50 }, (_, index) => ({ description: `Serviço ${index + 1}`, quantity: 1.005, unitValue: 1 }));
    expect(chargeTotalCents(items)).toBe(5050);
    const view = formatChargeTotals(buildQuoteView({
      issuerName: "Empresa São João", clientName: "José", date: "2026-12-07", validUntil: "2027-01-10", items,
    }));
    expect(view.totalFormatted).toMatch(/50,50/);
    expect(view.items[0].totalValueFormatted).toMatch(/1,01/);
    const bytes = await buildChargePdf({ ...view, paymentDetails: "Pix: teste@exemplo.com" });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getTitle()).toBe("Cobrança comercial");
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
});
