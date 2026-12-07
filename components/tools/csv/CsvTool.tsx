"use client";

import { useMemo, useState } from "react";
import { SelectField } from "@/components/forms/SelectField";
import { TextField } from "@/components/forms/TextField";
import { FileUploadDropzone } from "@/components/tools/pdf-shared/FileUploadDropzone";
import { Button } from "@/components/ui/Button";
import { trackToolUse } from "@/lib/analytics/tool-demand";
import { useToolFile } from "@/lib/client/tool-file-handoff";
import { normalizeForSearch } from "@/lib/formatters/text";
import { downloadBlob } from "@/lib/pdf/browser-download";
import { isCsvDelimiter, parseCsv, parseCsvNumber, readCsvFile, serializeCsv } from "@/lib/data-tools/csv";

const PAGE_ROWS = 25;
const CHART_LIMIT = 12;
const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });

export function CsvTool() {
  const [source, setSource] = useState<{ name: string; text: string } | null>(null);
  const [delimiter, setDelimiter] = useState("auto");
  const [filter, setFilter] = useState("");
  const [filterColumn, setFilterColumn] = useState(-1);
  const [groupColumn, setGroupColumn] = useState(0);
  const [valueColumn, setValueColumn] = useState(-1);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const { table, parseError } = useMemo(() => {
    if (!source) return {};
    try {
      return { table: parseCsv(source.text, isCsvDelimiter(delimiter) ? delimiter : undefined) };
    } catch (cause) {
      return { parseError: cause instanceof Error ? cause.message : "Não foi possível interpretar este CSV." };
    }
  }, [source, delimiter]);

  const rows = useMemo(() => {
    const query = normalizeForSearch(filter.trim());
    if (!table) return [];
    if (!query) return table.rows;
    return table.rows.filter((row) => filterColumn < 0
      ? row.some((value) => normalizeForSearch(value).includes(query))
      : normalizeForSearch(row[filterColumn] ?? "").includes(query));
  }, [table, filter, filterColumn]);

  const chart = useMemo(() => {
    if (valueColumn < 0) return [];
    const totals = new Map<string, number>();
    for (const row of rows) {
      const number = parseCsvNumber(row[valueColumn] ?? "");
      if (number === null) continue;
      const label = row[groupColumn]?.trim() || "(Em branco)";
      const next = (totals.get(label) ?? 0) + number;
      if (Number.isFinite(next)) totals.set(label, next);
    }
    return [...totals.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, CHART_LIMIT);
  }, [rows, groupColumn, valueColumn]);

  function resetOptions() {
    setFilter("");
    setFilterColumn(-1);
    setGroupColumn(0);
    setValueColumn(-1);
    setPage(0);
  }

  async function selectFiles(files: File[]) {
    if (busy) return;
    if (files.length !== 1) {
      setError("Escolha um arquivo CSV por vez.");
      return;
    }
    setBusy(true);
    setError("");
    const [file] = files;
    try {
      const content = await readCsvFile(file);
      if (content.includes("\0")) throw new Error("Este arquivo não é um CSV de texto.");
      setSource({ name: file.name, text: content });
      setDelimiter("auto");
      resetOptions();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível abrir o arquivo.");
    } finally {
      setBusy(false);
    }
  }

  useToolFile("analisar-csv", selectFiles);

  function download() {
    if (!table || !source) return;
    const csv = serializeCsv(table.headers, rows, table.delimiter);
    void trackToolUse("analisar-csv");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${source.name.replace(/\.csv$/i, "")}-filtrado.csv`);
  }

  const columns = table?.headers.map((header, index) => <option key={index} value={index}>{header} ({index + 1})</option>);
  const maxValue = Math.max(...chart.map(([, value]) => Math.abs(value)), 0) || 1;

  return (
    <div className="space-y-5">
      <p className="rounded-lg bg-teal-50 p-3 text-sm text-teal-950">O arquivo é lido, filtrado e exportado no seu navegador.</p>
      {!source ? (
        <FileUploadDropzone inputId="csv-file" title="Arraste um CSV aqui" description="Abra uma planilha salva no formato CSV."
          limitDescription="Até 10 MB, 50 mil linhas, 100 colunas e 500 mil células." accept=".csv,text/csv"
          buttonLabel="Selecionar CSV" disabled={busy} onFilesSelected={selectFiles} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 break-all font-medium">{source.name}</p>
            <Button variant="secondary" type="button" onClick={() => { setSource(null); setError(""); }}>Trocar arquivo</Button>
          </div>
          <SelectField id="csv-delimiter" label="Separador" value={delimiter} onChange={(event) => {
            setDelimiter(event.target.value);
            resetOptions();
          }}>
            <option value="auto">Detectar automaticamente</option>
            <option value=";">Ponto e vírgula (;)</option>
            <option value=",">Vírgula (,)</option>
            <option value={"\t"}>Tabulação</option>
          </SelectField>
        </>
      )}
      {busy && <p role="status">Lendo o CSV…</p>}
      {(error || parseError) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error || parseError}</p>}
      {table && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField id="csv-filter-column" label="Coluna para filtrar" value={filterColumn} onChange={(event) => {
              setFilterColumn(Number(event.target.value)); setPage(0);
            }}><option value={-1}>Todas as colunas</option>{columns}</SelectField>
            <TextField id="csv-filter" label="Filtrar linhas" type="search" value={filter} onChange={(event) => {
              setFilter(event.target.value); setPage(0);
            }} />
          </div>
          <p role="status" className="text-sm text-zinc-700">{numberFormat.format(rows.length)} de {numberFormat.format(table.rows.length)} linhas</p>
          <div className="overflow-x-auto rounded-lg border border-zinc-200">
            <table className="w-full text-sm">
              <caption className="sr-only">Prévia das linhas do CSV</caption>
              <thead className="bg-zinc-100 text-left">
                <tr>{table.headers.map((header, index) => <th scope="col" className="px-3 py-2" key={index}>{header}</th>)}</tr>
              </thead>
              <tbody>{rows.slice(page * PAGE_ROWS, (page + 1) * PAGE_ROWS).map((row, index) => (
                <tr key={index} className="border-t border-zinc-100">
                  {row.map((cell, column) => <td key={column} className="max-w-64 whitespace-pre-wrap break-words px-3 py-2 align-top">{cell}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button>
            <Button type="button" variant="secondary" disabled={(page + 1) * PAGE_ROWS >= rows.length} onClick={() => setPage(page + 1)}>Próxima</Button>
            <Button type="button" disabled={!rows.length} onClick={download}>Baixar CSV filtrado</Button>
          </div>
          <section className="space-y-3 rounded-lg border border-zinc-200 p-4">
            <h2 className="font-semibold">Gráfico de barras</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField label="Agrupar por" id="csv-chart-group" value={groupColumn} onChange={(event) => setGroupColumn(Number(event.target.value))}>{columns}</SelectField>
              <SelectField label="Somar valores de" id="csv-chart-value" value={valueColumn} onChange={(event) => setValueColumn(Number(event.target.value))}>
                <option value={-1}>Escolha uma coluna numérica</option>{columns}
              </SelectField>
            </div>
            {valueColumn >= 0 && (
              chart.length ? (
                <>
                  <p className="text-xs text-zinc-600">Até 12 grupos, ordenados pelo maior valor absoluto.</p>
                  <ul className="space-y-2" aria-label="Totais por grupo">
                    {chart.map(([label, value]) => (
                      <li key={label} className="grid grid-cols-[1fr_2fr_auto] items-center gap-2 text-sm">
                        <span className="break-all">{label}</span>
                        <div className="relative h-2 rounded bg-zinc-100" aria-hidden>
                          <div className="absolute inset-y-0 left-1/2 border-l border-zinc-300" />
                          <div className={`absolute inset-y-0 rounded ${value < 0 ? "right-1/2 bg-orange-600" : "left-1/2 bg-teal-700"}`}
                            style={{ width: `${Math.abs(value) / maxValue * 50}%` }} />
                        </div>
                        <span className="text-right tabular-nums">{numberFormat.format(value)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <p className="text-sm text-zinc-600">Nenhum número foi encontrado nas linhas filtradas.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
