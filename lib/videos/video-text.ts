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

export function drawVideoText(canvas: HTMLCanvasElement, text: VideoText) {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (text.value.trim()) paintVideoText(context, text);
}

export function paintVideoCaption(context: CanvasRenderingContext2D, value: string) {
  paintVideoText(context, { ...defaultVideoText, position: "bottom", size: 5.5, value }, 0.11);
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
