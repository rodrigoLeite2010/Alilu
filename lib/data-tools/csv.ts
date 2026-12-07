import { parseLocaleNumberBRL } from "@/lib/validators/number";

export type CsvDelimiter = ";" | "," | "\t";
export type CsvTable = { headers: string[]; rows: string[][]; delimiter: CsvDelimiter };

const delimiters: CsvDelimiter[] = [";", ",", "\t"];
export const MAX_CSV_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 50_000;
const MAX_COLUMNS = 100;
const MAX_CELLS = 500_000;

function detectDelimiter(text: string): CsvDelimiter {
  const counts = { ";": 0, ",": 0, "\t": 0 };
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    if (quoted) continue;
    if (char === "\n" || char === "\r") break;
    if (char === ";" || char === "," || char === "\t") counts[char]++;
  }
  return counts[";"] >= counts[","] && counts[";"] >= counts["\t"] ? ";" : counts[","] >= counts["\t"] ? "," : "\t";
}

export function parseCsv(input: string, selected?: CsvDelimiter): CsvTable {
  const text = input.replace(/^\uFEFF/, "");
  const delimiter = selected ?? detectDelimiter(text.trimStart());
  const records: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  let closedQuote = false;
  let cells = 0;

  function pushCell() {
    if (row.length >= MAX_COLUMNS || ++cells > MAX_CELLS) throw new Error("O CSV excede 100 colunas ou 500 mil células.");
    row.push(value);
    value = "";
    closedQuote = false;
  }

  function pushRow() {
    if (!row.length && !value && !closedQuote) return;
    pushCell();
    if (records.length > MAX_ROWS) throw new Error("O CSV excede 50 mil linhas de dados.");
    records.push(row);
    row = [];
  }

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[index + 1] === '"') { value += '"'; index++; }
      else { quoted = false; closedQuote = true; }
      continue;
    }
    if (char === delimiter) {
      pushCell();
    } else if (char === "\r" || char === "\n") {
      pushRow();
      if (char === "\r" && text[index + 1] === "\n") index++;
    } else if (closedQuote) {
      if (char !== " " && char !== "\t") throw new Error("Há texto após o fechamento de um campo entre aspas.");
    } else if (char === '"' && !value) {
      quoted = true;
    } else {
      value += char;
    }
  }

  if (quoted) throw new Error("O CSV tem um campo com aspas abertas.");
  pushRow();
  const [header, ...rows] = records;
  if (!header) throw new Error("O arquivo CSV está vazio.");
  const width = records.reduce((current, record) => Math.max(current, record.length), 0);
  if ((rows.length + 1) * width > MAX_CELLS) throw new Error("O CSV excede 500 mil células após preencher as colunas vazias.");
  return {
    delimiter,
    headers: Array.from({ length: width }, (_, index) => header[index]?.trim() || `Coluna ${index + 1}`),
    rows: rows.map((record) => Array.from({ length: width }, (_, index) => record[index] ?? "")),
  };
}

export function parseCsvNumber(input: string): number | null {
  const text = input.trim().replace(/^R\$\s*/i, "");
  if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(text)) return parseLocaleNumberBRL(text.replace(/\./g, ""));
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+,\d+)$/.test(text)) return null;
  return parseLocaleNumberBRL(text);
}

export async function readCsvFile(file: File) {
  if (file.size > MAX_CSV_BYTES) throw new Error("Escolha um CSV de até 10 MB.");
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function serializeCsv(headers: string[], rows: string[][], delimiter: CsvDelimiter): string {
  return "\uFEFF" + [headers, ...rows].map((row) => row.map((cell) => {
    // Keep formula-like strings inert when the exported CSV is opened in a spreadsheet.
    const safe = (/^\s*[=+@-]|^[\t\r\n]/.test(cell) && parseCsvNumber(cell) === null) ? "'" + cell : cell;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(delimiter)).join("\r\n");
}

export function isCsvDelimiter(value: string): value is CsvDelimiter {
  return delimiters.some((delimiter) => delimiter === value);
}
