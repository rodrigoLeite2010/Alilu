"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/forms/SelectField";
import { TextareaField } from "@/components/forms/TextareaField";
import { diffLines, transformJson, type DiffLine } from "@/lib/data-tools/text-utilities";
import { downloadBlob } from "@/lib/pdf/browser-download";
import { trackToolUse } from "@/lib/analytics/tool-demand";

export function JsonTool() {
  const [source, setSource] = useState("");
  const [indent, setIndent] = useState("2");
  const [result, setResult] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function process(mode: "format" | "minify" | "validate") {
    setError("");
    setResult("");
    setMessage("");
    try {
      const output = transformJson(source, mode === "format" ? Number(indent) : 0);
      if (mode !== "validate") setResult(output);
      setMessage(mode === "validate" ? "JSON válido." : "JSON pronto.");
      void trackToolUse("formatar-json");
    } catch (cause) {
      setError(cause instanceof SyntaxError ? `JSON inválido. ${cause.message}` : (cause as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <TextareaField id="json-source" label="JSON de entrada" value={source} rows={9} maxLength={1_000_000} spellCheck={false}
        onChange={(event) => { setSource(event.target.value); setResult(""); setMessage(""); setError(""); }} />
      <SelectField id="json-indent" label="Indentação" value={indent} className="max-w-48"
        onChange={(event) => setIndent(event.target.value)}>
        <option value="2">2 espaços</option><option value="4">4 espaços</option>
      </SelectField>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!source.trim()} onClick={() => process("format")}>Formatar</Button>
        <Button type="button" variant="secondary" disabled={!source.trim()} onClick={() => process("minify")}>Compactar</Button>
        <Button type="button" variant="secondary" disabled={!source.trim()} onClick={() => process("validate")}>Validar</Button>
      </div>
      {error && <p role="alert" className="break-words text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="text-sm text-zinc-700">{message}</p>}
      {result && (
        <>
          <TextareaField id="json-result" label="JSON de saída" rows={9} readOnly value={result} />
          <Button type="button" onClick={() => downloadBlob(new Blob([result], { type: "application/json" }), "resultado.json")}>Baixar JSON</Button>
        </>
      )}
    </div>
  );
}

const lineClasses = { equal: "text-zinc-600", remove: "bg-red-50 text-red-900", add: "bg-emerald-50 text-emerald-900" };
const marks = { equal: " ", remove: "−", add: "+" };

export function TextCompareTool() {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [result, setResult] = useState<DiffLine[] | null>(null);
  const [error, setError] = useState("");

  function compare() {
    setError("");
    try {
      setResult(diffLines(before, after));
      void trackToolUse("comparar-textos");
    } catch (cause) {
      setResult(null);
      setError((cause as Error).message);
    }
  }

  const additions = result?.filter((line) => line.type === "add").length ?? 0;
  const removals = result?.filter((line) => line.type === "remove").length ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextareaField id="diff-before" label="Texto original" rows={8} maxLength={300_000} value={before}
          onChange={(event) => { setBefore(event.target.value); setResult(null); setError(""); }} />
        <TextareaField id="diff-after" label="Texto revisado" rows={8} maxLength={300_000} value={after}
          onChange={(event) => { setAfter(event.target.value); setResult(null); setError(""); }} />
      </div>
      <Button type="button" disabled={!before && !after} onClick={compare}>Comparar textos</Button>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {result && (
        <section className="space-y-2" aria-label="Diferenças entre os textos">
          <p role="status" className="text-sm text-zinc-700">
            {additions || removals
              ? `${additions} ${additions === 1 ? "linha adicionada" : "linhas adicionadas"} · ${removals} ${removals === 1 ? "linha removida" : "linhas removidas"}`
              : "Textos idênticos."}
          </p>
          <pre tabIndex={0} className="max-h-112 overflow-auto rounded-lg border border-zinc-200 text-sm">
            {result.map((line, index) => (
              <code key={index} className={`block min-w-max px-2 ${lineClasses[line.type]}`}>{marks[line.type]} {line.text || "\u00A0"}</code>
            ))}
          </pre>
        </section>
      )}
    </div>
  );
}
