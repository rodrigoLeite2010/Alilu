// @vitest-environment node
import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";
import { anchorWatermark, VideoEditError, watermarkRect } from "@/lib/videos/edit-video";
import { PartsQueue, type RenderPart, type VideoPart } from "@/lib/videos/parts-queue";
import { zipVideos } from "@/lib/videos/parts-zip";
import { equalBoundaries, partFileName, partsZipName, rangesFromBoundaries } from "@/lib/videos/split-parts";

describe("divisão em partes", () => {
  it("5 minutos em 5 partes: 1 minuto cada, sem buraco nem sobreposição", () => {
    const parts = rangesFromBoundaries(equalBoundaries(0, 300, 5));
    expect(parts.map(({ start, end }) => [start, end])).toEqual([[0, 60], [60, 120], [120, 180], [180, 240], [240, 300]]);
    expect(parts.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5]);
  });

  it("cobre o trecho inteiro mesmo quando a conta não é exata", () => {
    const parts = rangesFromBoundaries(equalBoundaries(1.1, 62.37, 7));
    expect(parts[0].start).toBe(1.1);
    expect(parts.at(-1)?.end).toBe(62.37);
    parts.slice(1).forEach((part, index) => expect(part.start).toBe(parts[index].end));
  });

  it("nomeia os arquivos na ordem, sem acentos nem caracteres inválidos", () => {
    expect(partFileName("video_original.mov", 1, "mp4")).toBe("video_original_parte_01.mp4");
    expect(partFileName("Ação: fim? (v2).mp4", 12, "mp4")).toBe("Acao_fim_v2_parte_12.mp4");
    expect(partFileName("日本.mp4", 1, "mp4")).toBe("video_parte_01.mp4");
    expect(partsZipName("video_original.mp4")).toBe("video_original_partes.zip");
  });
});

describe("posição proporcional do logo", () => {
  it("um logo encostado no canto continua no canto em outro formato de vídeo", () => {
    const saved = anchorWatermark(watermarkRect(1080, 1920, 2, { x: 1, y: 1, scale: 0.3 }));
    expect(saved).toEqual({ alignX: 1, alignY: 1, scale: 0.3 });
    for (const [width, height] of [[1080, 1920], [1920, 1080], [720, 720]]) {
      const rect = watermarkRect(width, height, 2, saved);
      expect(rect.x + rect.width).toBeCloseTo(1);
      expect(rect.y + rect.height).toBeCloseTo(1);
      expect(rect.width * width / (rect.height * height)).toBeCloseTo(2);
    }
  });

  it("salvar e aplicar no mesmo formato não desloca o logo", () => {
    const rect = watermarkRect(1280, 720, 1.5, { x: 0.42, y: 0.13, scale: 0.25 });
    const restored = watermarkRect(1280, 720, 1.5, anchorWatermark(rect));
    for (const key of ["x", "y", "width", "height"] as const) expect(restored[key]).toBeCloseTo(rect[key]);
  });
});

describe("fila de renderização", () => {
  const ranges = rangesFromBoundaries([0, 1, 2, 3]);
  function setup(render: RenderPart) {
    let parts: VideoPart[] = [];
    const queue = new PartsQueue(ranges, render, (next) => { parts = next; });
    return { queue, statuses: () => parts.map(({ status }) => status), parts: () => parts };
  }
  const video = (number: number) => ({ blob: new Blob([`v${number}`]), name: `v_${number}.mp4` });

  it("processa uma parte por vez e libera cada uma assim que termina", async () => {
    const finish: (() => void)[] = [];
    const { queue, statuses, parts } = setup((range, _signal, onProgress) => new Promise((resolve) => {
      onProgress(0.65);
      finish.push(() => resolve(video(range.number)));
    }));
    const run = queue.run();
    expect(statuses()).toEqual(["processing", "waiting", "waiting"]);
    expect(parts()[0].progress).toBe(65);
    finish[0]();
    await vi.waitFor(() => expect(statuses()).toEqual(["done", "processing", "waiting"]));
    expect(parts()[0].result?.url).toMatch(/^blob:/);
    finish[1]();
    await vi.waitFor(() => expect(finish).toHaveLength(3));
    finish[2]();
    await run;
    expect(statuses()).toEqual(["done", "done", "done"]);
  });

  it("uma falha não interrompe as outras e só ela é refeita", async () => {
    const calls: number[] = [];
    let broken = true;
    const { queue, statuses, parts } = setup(async ({ number }) => {
      calls.push(number);
      if (number === 2 && broken) throw new VideoEditError("Sem memória.");
      return video(number);
    });
    await queue.run();
    expect(statuses()).toEqual(["done", "error", "done"]);
    expect(parts()[1].error).toBe("Sem memória.");
    broken = false;
    await queue.retry([1, 2]);
    expect(calls).toEqual([1, 2, 3, 2]);
    expect(statuses()).toEqual(["done", "done", "done"]);
    expect(parts()[1].error).toBeUndefined();
  });

  it("cancelar mantém as prontas e permite continuar", async () => {
    let block = true;
    const { queue, statuses } = setup(({ number }, signal) => number === 2 && block
      ? new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)))
      : Promise.resolve(video(number)));
    const run = queue.run();
    await vi.waitFor(() => expect(statuses()[1]).toBe("processing"));
    queue.cancel();
    await run;
    expect(statuses()).toEqual(["done", "cancelled", "cancelled"]);
    block = false;
    await queue.retry([2, 3]);
    expect(statuses()).toEqual(["done", "done", "done"]);
  });

  it("descartar libera os vídeos da memória", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const { queue, parts } = setup(async ({ number }) => video(number));
    await queue.run();
    queue.dispose();
    expect(revoke.mock.calls.map(([url]) => url)).toEqual(parts().map(({ result }) => result?.url));
    revoke.mockRestore();
  });
});

describe("ZIP das partes", () => {
  it("gera um arquivo válido, com o conteúdo e a data de cada vídeo", async () => {
    const files = [
      { name: "a_parte_01.mp4", blob: new Blob([new Uint8Array(200_000).map((_, index) => index % 251)]) },
      { name: "a_parte_02.mp4", blob: new Blob(["dois"]) },
    ];
    const zip = await JSZip.loadAsync(await (await zipVideos(files)).arrayBuffer(), { checkCRC32: true });
    expect(Object.keys(zip.files)).toEqual(files.map(({ name }) => name));
    for (const { name, blob } of files) {
      expect(await zip.file(name)?.async("uint8array")).toEqual(new Uint8Array(await blob.arrayBuffer()));
    }
  });

  it("avisa quando passa do limite de 4 GB", async () => {
    const huge = { size: 5 * 1024 ** 3 } as Blob;
    await expect(zipVideos([{ name: "x.mp4", blob: huge }])).rejects.toThrow("mais de 4 GB");
  });
});
