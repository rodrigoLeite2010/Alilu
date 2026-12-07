export const IMAGE_FORMATS = {
  "image/jpeg": { label: "JPG", extension: "jpg" },
  "image/png": { label: "PNG", extension: "png" },
  "image/webp": { label: "WebP", extension: "webp" },
} as const;

export type ImageFormat = keyof typeof IMAGE_FORMATS;

export const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_EDGE = 8192;
const MAX_IMAGE_PIXELS = 16_000_000;

export async function detectImageFormat(file: File): Promise<ImageFormat | null> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";

  const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (pngSignature.every((byte, index) => bytes[index] === byte)) return "image/png";

  const header = new TextDecoder().decode(bytes);
  if (header.startsWith("RIFF") && header.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

export function validateImageDimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
    || width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE || width * height > MAX_IMAGE_PIXELS) {
    throw new Error("Use dimensões inteiras de até 8.192 px por lado e 16 megapixels no total.");
  }
}

export async function encodeImage(
  image: HTMLImageElement,
  width: number,
  height: number,
  format: ImageFormat,
  quality: number,
): Promise<Blob> {
  validateImageDimensions(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Este navegador não conseguiu preparar a imagem.");
    context.imageSmoothingQuality = "high";
    if (format === "image/jpeg") {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, quality));
    if (blob?.type !== format) {
      throw new Error(`Este navegador não conseguiu exportar em ${IMAGE_FORMATS[format].label}. Experimente outro formato.`);
    }
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
