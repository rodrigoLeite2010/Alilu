import { normalizeForSearch } from "@/lib/formatters/text";

export const demandLabels = {
  json: "JSON",
  diff: "Comparação de textos",
  zip: "ZIP",
  audio: "Áudio de vídeo",
  frames: "Quadros de vídeo",
  csv: "CSV e gráficos",
  "pdf-organizer": "Organização de PDF",
  charge: "Cobrança",
  image: "Imagens",
  other: "Outros assuntos",
};

export const usageLabels = {
  "organizar-pdf": "Organizar PDF",
  "analisar-csv": "Analisar CSV",
  "gerador-cobranca": "Gerar cobrança",
  "redimensionar-imagem": "Redimensionar imagem",
  "comprimir-imagem": "Comprimir imagem",
  "converter-imagem": "Converter imagem",
  "formatar-json": "JSON",
  "comparar-textos": "Comparar textos",
  zip: "ZIP",
  "extrair-audio-video": "Extrair áudio",
  "extrair-quadros-video": "Extrair quadros",
};

export type Demand = keyof typeof demandLabels;
export type TrackedTool = keyof typeof usageLabels;

export function classifyToolDemand(query: string): Demand {
  const search = normalizeForSearch(query);
  if (/\bjson\b/.test(search)) return "json";
  if (/\b(diff|comparar textos?|comparador de textos?|diferenca entre textos)\b/.test(search)) return "diff";
  if (/\b(zip|descompactar|arquivos compactados)\b/.test(search)) return "zip";
  if (/\b(audio|trilha sonora|wav)\b/.test(search)) return "audio";
  if (/\b(quadros?|frames?|fotogramas?)\b/.test(search)) return "frames";
  if (/\b(csv|planilha|grafico)\b/.test(search)) return "csv";
  if (/\b(pdf)\b/.test(search) && /organiz|reorden|duplic|exclu/.test(search)) return "pdf-organizer";
  if (/\b(cobranca|fatura)\b/.test(search)) return "charge";
  if (/\b(imagem|foto|png|jpg|webp)\b/.test(search)) return "image";
  return "other";
}
