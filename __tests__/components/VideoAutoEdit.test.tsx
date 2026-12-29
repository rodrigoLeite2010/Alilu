// Fluxo da tela: configurações salvas → importar → partes prontas.
// A renderização real (WebCodecs) não existe no jsdom e é simulada aqui.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoEditor } from "@/components/videos/VideoEditor";
import { defaultAutoEditSettings } from "@/lib/videos/auto-edit/auto-edit-config";
import { equalBoundaries, rangesFromBoundaries } from "@/lib/videos/split-parts";

const editVideo = vi.hoisted(() => vi.fn());
vi.mock("@/lib/videos/edit-video", async (original) => ({ ...await original<object>(), editVideo }));
vi.mock("@/lib/videos/split-parts", async (original) => ({
  ...await original<object>(),
  planParts: async (_file: File, start: number, end: number, count: number) => rangesFromBoundaries(equalBoundaries(start, end, count)),
}));

const saved = {
  ...defaultAutoEditSettings,
  autoProcess: true,
  logo: { placement: { alignX: 1, alignY: 1, scale: 0.3 }, opacity: 0.8, visible: true },
};
let fetchMock: ReturnType<typeof vi.fn>;

function mockApi({ authenticated = true, settings = saved, logoFileName = "logo.png" as string | null, status = 200 } = {}) {
  fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
    if (options?.method) return new Response(null, { status: 204 });
    if (url.endsWith("/logo")) return new Response("png", { headers: { "Content-Type": "image/png" } });
    return Response.json({ authenticated, settings, logoFileName }, { status });
  });
  vi.stubGlobal("fetch", fetchMock);
}

async function importVideo(name = "video_original.mp4") {
  fireEvent.change(screen.getByLabelText("Arquivo de vídeo"), { target: { files: [new File(["v"], name, { type: "video/mp4" })] } });
  const video = await screen.findByLabelText("Prévia do vídeo");
  Object.defineProperties(video, { videoWidth: { value: 1080 }, videoHeight: { value: 1920 }, duration: { value: 300 } });
  fireEvent.loadedMetadata(video);
}

function openLogo(container: HTMLElement) {
  const image = container.querySelector<HTMLImageElement>('img[alt=""]')!;
  Object.defineProperties(image, { naturalWidth: { value: 400 }, naturalHeight: { value: 200 } });
  fireEvent.load(image);
  return image;
}

beforeEach(() => {
  let url = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:${++url}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    const noop = () => undefined;
    return {
      canvas: this, measureText: () => ({ width: 100 }), clearRect: noop, drawImage: noop, save: noop, restore: noop,
      strokeText: noop, fillText: noop, beginPath: noop, roundRect: noop, fill: noop,
    } as never;
  });
  Element.prototype.scrollIntoView = vi.fn();
  editVideo.mockReset().mockImplementation(async () => ({ blob: new Blob(["mp4"]), extension: "mp4" }));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("edição automática no editor de vídeo", () => {
  it("importar basta: aplica o que está salvo e entrega as 5 partes para baixar", async () => {
    mockApi();
    const { container } = render(<VideoEditor />);
    await screen.findByText(/salvas automaticamente/);
    await importVideo();
    // Espera o logo: nenhuma parte pode sair sem ele.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(editVideo).not.toHaveBeenCalled();
    const logo = openLogo(container);

    await screen.findByText("5 de 5 concluídas");
    expect(editVideo.mock.calls.map(([options]) => [options.start, options.end])).toEqual([[0, 60], [60, 120], [120, 180], [180, 240], [240, 300]]);
    for (const [options] of editVideo.mock.calls) {
      expect(options.logo === logo).toBe(true);
      expect(options.placement).toEqual(saved.logo.placement);
      expect(options.logoOpacity).toBe(0.8);
      expect(options.textOverlay).toBeInstanceOf(HTMLCanvasElement);
    }
    expect(screen.getByRole("link", { name: "Baixar Parte 3" })).toHaveAttribute("download", "video_original_parte_03.mp4");
    expect(screen.getByRole("button", { name: /Baixar todas/ })).toBeEnabled();
  });

  it("um segundo vídeo usa o mesmo logo, sem configurar de novo", async () => {
    mockApi({ settings: { ...saved, partCount: 2 } });
    const { container } = render(<VideoEditor />);
    await screen.findByText(/salvas automaticamente/);
    await importVideo("um.mp4");
    openLogo(container);
    await screen.findByText("2 de 2 concluídas");
    await importVideo("dois.mp4");
    await waitFor(() => expect(editVideo).toHaveBeenCalledTimes(4));
    expect(await screen.findByRole("link", { name: "Baixar Parte 2" })).toHaveAttribute("download", "dois_parte_02.mp4");
    expect(editVideo.mock.calls[3][0].logo === editVideo.mock.calls[0][0].logo).toBe(true);
    expect(editVideo.mock.calls[3][0].logo).toBeInstanceOf(HTMLImageElement);
  });

  it("com o automático desligado, espera a edição manual", async () => {
    mockApi({ settings: { ...saved, autoProcess: false, partCount: 3 }, logoFileName: null });
    render(<VideoEditor />);
    await screen.findByText(/salvas automaticamente/);
    await importVideo();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(editVideo).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Fim (s)"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "Gerar 3 partes" }));
    await screen.findByText("3 de 3 concluídas");
    expect(editVideo.mock.calls.map(([options]) => options.end)).toEqual([10, 20, 30]);
  });

  it("a parte com erro mostra o motivo e é refeita sozinha", async () => {
    mockApi({ settings: { ...saved, partCount: 3 }, logoFileName: null });
    editVideo.mockResolvedValueOnce({ blob: new Blob(["1"]), extension: "mp4" }).mockRejectedValueOnce(new Error("falha interna"));
    render(<VideoEditor />);
    await screen.findByText(/salvas automaticamente/);
    await importVideo();
    await screen.findByText("2 de 3 concluídas");
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível gerar esta parte");
    fireEvent.click(screen.getByRole("button", { name: "Tentar Parte 2 novamente" }));
    await screen.findByText("3 de 3 concluídas");
    expect(editVideo).toHaveBeenCalledTimes(4);
    expect(editVideo.mock.calls[3][0].start).toBe(100);
  });

  it("salva as alterações na conta e restaura os padrões", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mockApi();
    render(<VideoEditor />);
    await screen.findByText(/salvas automaticamente/);
    const count = screen.getByLabelText("Quantidade de partes");
    fireEvent.change(count, { target: { value: "" } });
    fireEvent.change(count, { target: { value: "8" } });
    await screen.findByText("Configurações salvas na sua conta.", undefined, { timeout: 3000 });
    const puts = fetchMock.mock.calls.filter(([, options]) => options?.method === "PUT");
    expect(puts).toHaveLength(1);
    expect(JSON.parse(puts[0][1].body)).toEqual({ ...saved, partCount: 8 });

    fireEvent.click(screen.getByRole("button", { name: "Restaurar configurações padrão" }));
    await waitFor(() => expect(fetchMock.mock.calls.at(-1)?.[1]).toMatchObject({ method: "DELETE" }));
    expect(screen.queryByAltText("Logo atual")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Processar automaticamente ao importar")).not.toBeChecked();
  });

  it("se a carga falhar, avisa e nunca sobrescreve o que está salvo", async () => {
    mockApi({ status: 500 });
    render(<VideoEditor />);
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("button", { name: "Tentar carregar novamente" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Quantidade de partes"), { target: { value: "8" } });
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(fetchMock.mock.calls.some(([, options]) => options?.method)).toBe(false);
  });
});
