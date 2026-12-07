import { describe, expect, it } from "vitest";
import { classifyToolDemand } from "@/lib/analytics/tool-demand-topics";
import { diffLines, transformJson } from "@/lib/data-tools/text-utilities";

describe("local text utilities", () => {
  it("formats JSON without changing number spelling, duplicate keys or punctuation inside strings", () => {
    const source = '{ "id": 9007199254740993, "id": 1e-9, "a": ["a,[]{}",{}] }';
    expect(transformJson(source, 2)).toContain('"id": 9007199254740993,\n  "id": 1e-9');
    expect(transformJson(source, 0)).toBe('{"id":9007199254740993,"id":1e-9,"a":["a,[]{}",{}]}');
    expect(() => transformJson('{"id":}', 2)).toThrow(SyntaxError);
  });

  it("compares line changes and normalizes line endings", () => {
    expect(diffLines("A\r\nB\nFim", "A\nC\nFim")).toEqual([
      { type: "equal", text: "A" }, { type: "remove", text: "B" }, { type: "add", text: "C" }, { type: "equal", text: "Fim" },
    ]);
  });

  it("only returns a predefined topic for a search", () => {
    expect(classifyToolDemand("Extrair Áudio de vídeo")).toBe("audio");
    expect(classifyToolDemand("abc@example.com")).toBe("other");
  });
});
