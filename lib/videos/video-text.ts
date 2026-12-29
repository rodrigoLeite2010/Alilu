import { wrapMeasuredLines } from "@/lib/instagram/carousel/text-fit";
import { DEFAULT_FONT_ID, getFontById } from "@/lib/instagram/fonts";

export const videoTextPositions = {
  top: "Superior",
  center: "Centro",
  bottom: "Inferior",
} as const;

export interface VideoText {
  value: string;
  fontId: string;
  size: number;
  position: keyof typeof videoTextPositions;
}

export const defaultVideoText: VideoText = {
  value: "",
  fontId: DEFAULT_FONT_ID,
  size: 8,
  position: "center",
};

export const partLabelPositions = {
  "top-left": "Superior esquerdo",
  "top-center": "Superior central",
  "top-right": "Superior direito",
  "center-left": "Meio esquerdo",
  "center-center": "Centro",
  "center-right": "Meio direito",
  "bottom-left": "Inferior esquerdo",
  "bottom-center": "Inferior central",
  "bottom-right": "Inferior direito",
} as const;

/** Aparência do texto "Parte N". Tamanho e margens em % do lado menor do vídeo. */
export interface PartNumbering {
  enabled: boolean;
  fontId: string;
  bold: boolean;
  size: number;
  color: string;
  /** null = sem cor de fundo. */
  background: string | null;
  outlineColor: string;
  /** % do tamanho da fonte; 0 = sem contorno. */
  outlineWidth: number;
  opacity: number;
  position: keyof typeof partLabelPositions;
  marginX: number;
  marginY: number;
}

export const defaultPartNumbering: PartNumbering = {
  enabled: true,
  fontId: DEFAULT_FONT_ID,
  bold: true,
  size: 8,
  color: "#ffffff",
  background: null,
  outlineColor: "#18181b",
  outlineWidth: 14,
  opacity: 1,
  position: "top-center",
  marginX: 5,
  marginY: 7,
};

export function drawVideoText(canvas: HTMLCanvasElement, text: VideoText) {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (text.value.trim()) paintVideoText(context, text);
}

export function paintVideoCaption(context: CanvasRenderingContext2D, value: string) {
  paintVideoText(context, { ...defaultVideoText, position: "bottom", size: 5.5, value }, 0.11);
}

/** Desenha "Parte N". A opacidade vale para o conjunto (fundo, contorno e texto), sem um aparecer através do outro. */
export function paintPartLabel(context: CanvasRenderingContext2D, value: string, style: PartNumbering) {
  const { width, height } = context.canvas;
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const target = layer.getContext("2d");
  if (!target) return;

  const shortSide = Math.min(width, height);
  const marginX = shortSide * style.marginX / 100;
  const marginY = shortSide * style.marginY / 100;
  const font = (size: number) => `${style.bold ? "bold " : ""}${size}px ${getFontById(style.fontId).family}`;
  let fontSize = shortSide * style.size / 100;
  target.font = font(fontSize);
  const paddingRatio = Math.max(style.background ? 0.35 : 0, style.outlineWidth / 200);
  const fullWidth = target.measureText(value).width + fontSize * paddingRatio * 2;
  fontSize *= Math.min(1, (width - marginX * 2) / fullWidth);
  target.font = font(fontSize);

  const padding = fontSize * paddingRatio;
  const boxWidth = target.measureText(value).width + padding * 2;
  const boxHeight = fontSize * 1.2 + (style.background ? fontSize * 0.2 : 0);
  const [vertical, horizontal] = style.position.split("-");
  const x = horizontal === "left" ? marginX : horizontal === "right" ? width - marginX - boxWidth : (width - boxWidth) / 2;
  const y = vertical === "top" ? marginY : vertical === "bottom" ? height - marginY - boxHeight : (height - boxHeight) / 2;

  if (style.background) {
    target.fillStyle = style.background;
    target.beginPath();
    target.roundRect(x, y, boxWidth, boxHeight, fontSize * 0.2);
    target.fill();
  }
  target.textBaseline = "middle";
  target.lineJoin = "round";
  if (style.outlineWidth > 0) {
    target.lineWidth = fontSize * style.outlineWidth / 100;
    target.strokeStyle = style.outlineColor;
    target.strokeText(value, x + padding, y + boxHeight / 2);
  }
  target.fillStyle = style.color;
  target.fillText(value, x + padding, y + boxHeight / 2);

  context.save();
  context.globalAlpha = style.opacity;
  context.drawImage(layer, 0, 0);
  context.restore();
}

function paintVideoText(context: CanvasRenderingContext2D, text: VideoText, bottomMargin = 0.07) {
  const { width, height } = context.canvas;
  const shortSide = Math.min(width, height);
  const fontSize = shortSide * text.size / 100;
  const lineHeight = fontSize * 1.2;
  const padding = shortSide * 0.07;
  const maxWidth = width - padding * 2;

  context.save();
  context.font = `${fontSize}px ${getFontById(text.fontId).family}`;
  const lines = wrapMeasuredLines(context, text.value.trim(), maxWidth);
  const textHeight = lines.length * lineHeight;
  const scale = Math.min(1, (height - padding * 2) / textHeight);
  const scaledHeight = textHeight * scale;
  const top = text.position === "top" ? padding : text.position === "bottom" ? height - shortSide * bottomMargin - scaledHeight : (height - scaledHeight) / 2;

  context.translate(width / 2, top);
  context.scale(scale, scale);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = Math.max(1, fontSize * 0.1);
  context.strokeStyle = "#18181b";
  context.fillStyle = "#ffffff";
  for (const [index, line] of lines.entries()) {
    const y = (index + 0.5) * lineHeight;
    context.strokeText(line, 0, y, maxWidth);
    context.fillText(line, 0, y, maxWidth);
  }
  context.restore();
}
