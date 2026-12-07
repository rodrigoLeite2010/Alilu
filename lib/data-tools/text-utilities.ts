export function transformJson(source: string, indent: number): string {
  if (source.length > 1_000_000) throw new Error("Use um JSON de até 1 milhão de caracteres.");
  JSON.parse(source);
  // The parser validates syntax. Formatting the original tokens preserves exact numbers and duplicate keys.
  const tokens = source.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g) ?? [];
  if (!indent) return tokens.join("");

  let depth = 0;
  let length = 0;
  const output: string[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const previous = tokens[index - 1];
    const next = tokens[index + 1];
    let part = token;
    if (token === "{" || token === "[") {
      depth++;
      if (depth > 100) throw new Error("A formatação aceita até 100 níveis. A compactação continua disponível.");
      if (next !== "}" && next !== "]") part += "\n" + " ".repeat(depth * indent);
    } else if (token === "}" || token === "]") {
      depth--;
      if (previous !== "{" && previous !== "[") part = "\n" + " ".repeat(depth * indent) + token;
    } else if (token === ",") {
      part += "\n" + " ".repeat(depth * indent);
    } else if (token === ":") {
      part += " ";
    }
    length += part.length;
    if (length > 4_000_000) throw new Error("O JSON formatado excedeu 4 milhões de caracteres.");
    output.push(part);
  }
  return output.join("");
}

export type DiffLine = { type: "equal" | "remove" | "add"; text: string };

export function diffLines(before: string, after: string): DiffLine[] {
  const left = before ? before.split(/\r\n|\n|\r/) : [];
  const right = after ? after.split(/\r\n|\n|\r/) : [];
  if (left.length > 1200 || right.length > 1200 || before.length + after.length > 300_000) {
    throw new Error("Compare até 1.200 linhas por texto e 300 mil caracteres no total.");
  }

  const width = right.length + 1;
  const lengths = new Uint16Array((left.length + 1) * width);
  for (let row = left.length - 1; row >= 0; row--) {
    for (let column = right.length - 1; column >= 0; column--) {
      const position = row * width + column;
      lengths[position] = left[row] === right[column]
        ? 1 + lengths[position + width + 1]
        : Math.max(lengths[position + width], lengths[position + 1]);
    }
  }
  const lines: DiffLine[] = [];
  let row = 0;
  let column = 0;
  while (row < left.length || column < right.length) {
    const position = row * width + column;
    if (row < left.length && column < right.length && left[row] === right[column]) {
      lines.push({ type: "equal", text: left[row++] });
      column++;
    } else if (row < left.length && (column === right.length || lengths[position + width] >= lengths[position + 1])) {
      lines.push({ type: "remove", text: left[row++] });
    } else {
      lines.push({ type: "add", text: right[column++] });
    }
  }
  return lines;
}
