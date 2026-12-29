/**
 * ZIP dos vídeos prontos, sem recomprimir (MP4 já é comprimido) e sem
 * carregar os arquivos na memória: o Blob final só referencia os vídeos, e
 * cada um é lido em fluxo para calcular o CRC-32. O JSZip, usado nas outras
 * ferramentas, copiaria todos os vídeos para a memória da aba.
 */

const MAX_ZIP_SIZE = 0xffffffff;

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});

async function crc32(blob: Blob) {
  let crc = 0xffffffff;
  const reader = blob.stream().getReader();
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    const bytes = chunk.value;
    for (let index = 0; index < bytes.length; index += 1) crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function record(fields: readonly (readonly [size: 2 | 4, value: number])[]) {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [size]) => sum + size, 0)));
  let offset = 0;
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(offset, value, true);
    else view.setUint32(offset, value, true);
    offset += size;
  }
  return view.buffer;
}

export async function zipVideos(files: readonly { name: string; blob: Blob }[], date = new Date()): Promise<Blob> {
  // O formato ZIP clássico guarda tamanhos e posições em 32 bits.
  if (files.reduce((sum, { blob }) => sum + blob.size + 1024, 0) > MAX_ZIP_SIZE) {
    throw new Error("As partes somam mais de 4 GB. Baixe cada vídeo separadamente.");
  }
  const time = date.getHours() << 11 | date.getMinutes() << 5 | date.getSeconds() >> 1;
  const day = date.getFullYear() - 1980 << 9 | date.getMonth() + 1 << 5 | date.getDate();
  const content: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;

  for (const { name, blob } of files) {
    const fileName = new TextEncoder().encode(name);
    // Versão 2.0, nome em UTF-8 (0x0800), sem compressão (0).
    const common = [
      [2, 20], [2, 0x0800], [2, 0], [2, time], [2, day], [4, await crc32(blob)],
      [4, blob.size], [4, blob.size], [2, fileName.length], [2, 0],
    ] as const;
    const header = record([[4, 0x04034b50], ...common]);
    const entry = record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
    content.push(header, fileName, blob);
    directory.push(entry, fileName);
    offset += header.byteLength + fileName.length + blob.size;
    directorySize += entry.byteLength + fileName.length;
  }
  const end = record([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, directorySize], [4, offset], [2, 0]]);
  return new Blob([...content, ...directory, end], { type: "application/zip" });
}
