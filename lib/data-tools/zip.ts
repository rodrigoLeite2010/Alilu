import type JSZip from "jszip";
import type { JSZipObject } from "jszip";

export const MAX_ZIP_BYTES = 50 * 1024 * 1024;
export const MAX_ZIP_FILES = 200;

export function zipDownloadName(path: string): string {
  const name = path.split(/[/\\]/).pop()?.replace(/[\u0000-\u001f<>:"|?*]/g, "_").trim();
  return name && name !== "." && name !== ".." ? name : "arquivo";
}

export async function createLocalZip(files: File[]): Promise<Blob> {
  if (!files.length || files.length > MAX_ZIP_FILES || files.reduce((sum, file) => sum + file.size, 0) > MAX_ZIP_BYTES) {
    throw new Error("Escolha até 200 arquivos com tamanho combinado de até 50 MB.");
  }

  const { default: Zip } = await import("jszip");
  const archive = new Zip();
  const names = new Set<string>();
  for (const file of files) {
    const base = zipDownloadName(file.name);
    const dot = base.lastIndexOf(".");
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const extension = dot > 0 ? base.slice(dot) : "";
    let name = base;
    let suffix = 2;
    while (names.has(name.toLowerCase())) name = `${stem}-${suffix++}${extension}`;
    names.add(name.toLowerCase());
    archive.file(name, await file.arrayBuffer(), { date: new Date(file.lastModified || Date.now()) });
  }
  return archive.generateAsync({ type: "blob", compression: "DEFLATE" });
}

export async function openLocalZip(file: File): Promise<JSZipObject[]> {
  if (file.size > MAX_ZIP_BYTES) throw new Error("Escolha um ZIP de até 50 MB.");
  const { default: Zip } = await import("jszip");
  const archive: JSZip = await Zip.loadAsync(await file.arrayBuffer());
  const records = Object.values(archive.files);
  if (records.length > MAX_ZIP_FILES) throw new Error("O ZIP pode conter até 200 entradas.");
  return records.filter((entry) => !entry.dir);
}

export function readLocalZipEntry(entry: JSZipObject): Promise<Blob> {
  // JSZip implements this browser streaming API but omits it from JSZipObject in its typings.
  const browserEntry = entry as JSZipObject & {
    internalStream(type: "uint8array"): JSZip.JSZipStreamHelper<Uint8Array>;
  };
  return new Promise((resolve, reject) => {
    const chunks: ArrayBuffer[] = [];
    const stream = browserEntry.internalStream("uint8array");
    let total = 0;
    stream.on("data", (chunk) => {
      total += chunk.byteLength;
      if (total > MAX_ZIP_BYTES) {
        stream.pause();
        reject(new Error("O arquivo descompactado excede 50 MB."));
        return;
      }
      chunks.push(new Uint8Array(chunk).buffer);
    });
    stream.on("error", reject);
    stream.on("end", () => resolve(new Blob(chunks)));
    stream.resume();
  });
}
