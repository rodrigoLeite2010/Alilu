"use client";

import { useRef, useState } from "react";
import { QuoteForm } from "@/components/tools/quote/QuoteForm";
import { QuotePreview } from "@/components/tools/quote/QuotePreview";
import { QuoteActions } from "@/components/tools/quote/QuoteActions";
import { Button } from "@/components/ui/Button";
import { trackToolUse } from "@/lib/analytics/tool-demand";
import { downloadPdf } from "@/lib/pdf/browser-download";
import { buildChargePdf, formatChargeTotals } from "@/lib/quote/charge-pdf";
import { buildQuoteView, type QuoteInput, type QuoteView } from "@/lib/quote/build-quote";

/**
 * Componente principal do Gerador de Orçamento. Segue o mesmo padrão do
 * Gerador de Recibo: formulário e prévia se alternam, toda a lógica de
 * cálculo/formatação fica em lib/ (lib/quote/build-quote.ts), e todo o
 * estado vive apenas na memória do navegador.
 */
export function QuoteTool({ charge = false }: { charge?: boolean }) {
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [paymentDetails, setPaymentDetails] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  function handleReset() {
    setQuote(null);
    setError("");
    requestAnimationFrame(() => {
      containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function handleGenerate(input: QuoteInput) {
    const view = buildQuoteView(input);
    if (charge) {
      setPaymentDetails(input.paymentDetails ?? "");
    }
    setQuote(charge ? formatChargeTotals(view) : view);
  }

  async function downloadCharge() {
    if (!quote || !paymentDetails || downloading) return;
    setDownloading(true);
    setError("");
    try {
      const bytes = await buildChargePdf({ ...quote, paymentDetails });
      downloadPdf(bytes, "cobranca-comercial.pdf");
      void trackToolUse("gerador-cobranca");
    } catch {
      setError("Não foi possível gerar o PDF da cobrança.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div ref={containerRef}>
      {quote ? (
        <div>
          <QuotePreview quote={quote} paymentDetails={charge ? paymentDetails : undefined} />
          {charge ? (
            <div className="mt-6 flex flex-wrap gap-3 print:hidden">
              <Button type="button" disabled={downloading} onClick={downloadCharge}>{downloading ? "Gerando PDF…" : "Baixar cobrança em PDF"}</Button>
              <Button type="button" variant="secondary" disabled={downloading} onClick={handleReset}>Nova cobrança</Button>
              {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
            </div>
          ) : <QuoteActions onReset={handleReset} />}
        </div>
      ) : (
        <QuoteForm charge={charge} onGenerate={handleGenerate} />
      )}
    </div>
  );
}
