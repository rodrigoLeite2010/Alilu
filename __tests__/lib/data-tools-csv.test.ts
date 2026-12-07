import { describe, expect, it } from "vitest";
import { parseCsv, parseCsvNumber, serializeCsv } from "@/lib/data-tools/csv";

describe("CSV data utility", () => {
  it("detects semicolons and handles Brazilian decimals, BOM and multiline quoted fields", () => {
    const { headers, rows, delimiter } = parseCsv('\uFEFFProduto;Valor;Obs\r\n"Café; especial";1.234,56;"linha 1\r\nlinha ""2"""\r\n');
    expect(delimiter).toBe(";");
    expect(headers).toEqual(["Produto", "Valor", "Obs"]);
    expect(rows).toEqual([["Café; especial", "1.234,56", 'linha 1\r\nlinha "2"']]);
    expect(parseCsvNumber(rows[0][1])).toBe(1234.56);
    expect(parseCsvNumber("R$ -2.000")).toBe(-2000);
    expect(parseCsvNumber("3,2,1")).toBeNull();
  });

  it("escapes formula-like fields while leaving ordinary numbers readable", () => {
    const csv = serializeCsv(["nome", "valor"], [['=1+1', "-1,23"]], ";");
    expect(parseCsv(csv).rows).toEqual([["'=1+1", "-1,23"]]);
    expect(() => parseCsv('A;B\n"aberto')).toThrow(/aspas/);
  });
});
