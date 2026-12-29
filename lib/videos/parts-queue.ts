import { VideoEditError } from "./edit-video";
import type { PartRange } from "./split-parts";

export type PartStatus = "waiting" | "processing" | "done" | "error" | "cancelled";

export interface VideoPart extends PartRange {
  status: PartStatus;
  /** 0 a 100. */
  progress: number;
  error?: string;
  result?: { blob: Blob; url: string; name: string };
}

export type RenderPart = (
  range: PartRange,
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
) => Promise<{ blob: Blob; name: string }>;

/**
 * Fila de renderização das partes: UMA por vez, porque cada renderização já
 * ocupa o decodificador e o codificador do aparelho. Uma falha não
 * interrompe as demais, e cada parte pode ser refeita sozinha.
 */
export class PartsQueue {
  private parts: VideoPart[];
  private job: AbortController | null = null;
  private disposed = false;

  constructor(ranges: readonly PartRange[], private readonly render: RenderPart, private readonly onChange: (parts: VideoPart[]) => void) {
    this.parts = ranges.map((range) => ({ ...range, status: "waiting", progress: 0 }));
    onChange(this.parts);
  }

  private update(number: number, change: Partial<VideoPart>) {
    if (this.disposed) return;
    this.parts = this.parts.map((part) => part.number === number ? { ...part, ...change } : part);
    this.onChange(this.parts);
  }

  async run() {
    if (this.job || this.disposed) return;
    const job = new AbortController();
    this.job = job;
    let part: VideoPart | undefined;
    while (!job.signal.aborted && (part = this.parts.find(({ status }) => status === "waiting"))) {
      const { number } = part;
      let lastProgress = 0;
      this.update(number, { status: "processing", progress: 0, error: undefined });
      try {
        const { blob, name } = await this.render(part, job.signal, (fraction) => {
          const progress = Math.min(99, Math.round(fraction * 100));
          if (progress > lastProgress && !job.signal.aborted) this.update(number, { progress: lastProgress = progress });
        });
        job.signal.throwIfAborted();
        this.update(number, { status: "done", progress: 100, result: { blob, name, url: URL.createObjectURL(blob) } });
      } catch (error) {
        if (job.signal.aborted) break;
        this.update(number, {
          status: "error",
          progress: 0,
          error: error instanceof VideoEditError ? error.message : "Não foi possível gerar esta parte. Tente novamente.",
        });
      }
    }
    this.job = null;
    if (job.signal.aborted && !this.disposed) {
      this.parts = this.parts.map((item) => item.status === "waiting" || item.status === "processing"
        ? { ...item, status: "cancelled", progress: 0 } : item);
      this.onChange(this.parts);
    }
  }

  /** Refaz só as partes indicadas (com falha ou canceladas). Com a fila em andamento, elas entram no fim. */
  retry(numbers: readonly number[]) {
    for (const { number, status } of this.parts) {
      if (numbers.includes(number) && (status === "error" || status === "cancelled")) {
        this.update(number, { status: "waiting", progress: 0, error: undefined });
      }
    }
    return this.run();
  }

  cancel() {
    this.job?.abort();
  }

  /** Interrompe e libera a memória dos vídeos gerados. */
  dispose() {
    this.disposed = true;
    this.job?.abort();
    for (const { result } of this.parts) if (result) URL.revokeObjectURL(result.url);
  }
}
