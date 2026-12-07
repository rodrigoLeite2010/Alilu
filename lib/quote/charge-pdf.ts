import { formatCurrencyBRL } from "@/lib/formatters/currency";
import { calculateItemTotal, type QuoteItem, type QuoteView } from "./build-quote";

export type ChargeView = QuoteView & { paymentDetails: string };

function chargeItemCents(item: QuoteItem): number {
  const value = calculateItemTotal(item);
  return Math.round((value + value * Number.EPSILON) * 100);
}

export function chargeTotalCents(items: QuoteItem[]): number {
  return items.reduce((sum, item) => sum + chargeItemCents(item), 0);
}

export function formatChargeTotals(quote: QuoteView): QuoteView {
  return {
    ...quote,
    items: quote.items.map((item) => ({ ...item, totalValueFormatted: formatCurrencyBRL(chargeItemCents(item) / 100) })),
    totalFormatted: formatCurrencyBRL(chargeTotalCents(quote.items) / 100),
  };
}

export async function buildChargePdf(charge: ChargeView): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const document = await PDFDocument.create();
  document.setTitle("Cobrança comercial");
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(font.getCharacterSet());
  const width = 595.28;
  const height = 841.89;
  const margin = 44;
  const availableWidth = width - margin * 2;
  const brand = rgb(0.05, 0.33, 0.31);
  const ink = rgb(0.13, 0.16, 0.19);
  let page = document.addPage([width, height]);
  let y = height - margin;

  function text(value: string, size = 11, strong = false) {
    const face = strong ? bold : font;
    for (const paragraph of value.normalize("NFC").split(/\r?\n/)) {
      let line = "";
      function drawLine() {
        if (y < margin + size) {
          page = document.addPage([width, height]);
          y = height - margin;
        }
        if (line) page.drawText(line, { x: margin, y: y - size, size, color: strong ? brand : ink, font: face });
        y -= size + 5;
      }
      for (const character of paragraph) {
        const safe = character === "\t" ? " " : supported.has(character.codePointAt(0)!) ? character : "?";
        if (face.widthOfTextAtSize(line + safe, size) > availableWidth) {
          drawLine();
          line = "";
        }
        line += safe;
      }
      drawLine();
    }
  }

  text("Cobrança comercial", 23, true);
  text(`Emissão: ${charge.dateLine}`);
  text(`Vencimento: ${charge.validUntilLine ?? ""}`, 12, true);
  y -= 12;
  text(`Emitente: ${charge.issuerName}`, 12, true);
  if (charge.issuerDocumentLine) text(charge.issuerDocumentLine);
  if (charge.issuerContactLine) text(charge.issuerContactLine);
  text(`Cliente: ${charge.clientName}`, 12, true);
  if (charge.clientDocumentLine) text(charge.clientDocumentLine);
  y -= 12;
  text("Itens da cobrança", 14, true);
  for (const item of charge.items) {
    text(item.description, 11, true);
    text(`${item.quantityFormatted} × ${item.unitValueFormatted} = ${item.totalValueFormatted}`);
    y -= 4;
  }
  text(`Total a pagar: ${charge.totalFormatted}`, 16, true);
  y -= 10;
  text("Dados para pagamento", 14, true);
  text(charge.paymentDetails);
  if (charge.notes) {
    y -= 10;
    text("Observações", 12, true);
    text(charge.notes);
  }
  y -= 10;
  text("Documento comercial para cobrança. Sem valor fiscal.", 9);
  return document.save();
}
