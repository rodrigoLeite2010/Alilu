import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { YoutubeDownloader } from "@/components/youtube-import/YoutubeDownloader";

afterEach(() => vi.unstubAllGlobals());

it("ignora links duplicados e mantém o MP4 disponível se o outro vídeo falhar", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({
      error: "O YouTube bloqueou a conexão do servidor de download.",
      code: "DOWNLOAD_SERVER_RESTRICTED",
    }, { status: 503 }))
    .mockResolvedValueOnce(new Response("mp4", { headers: { "Content-Type": "video/mp4" } }));
  vi.stubGlobal("fetch", fetchMock);
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL() { return "blob:download"; }
    static revokeObjectURL = revokeObjectURL;
  });

  const { unmount } = render(<YoutubeDownloader />);
  fireEvent.change(screen.getByLabelText("Links dos vídeos"), {
    target: { value: "https://youtu.be/dQw4w9WgXcQ\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ\nhttps://youtu.be/jNQXAC9IVRw" },
  });
  const submit = screen.getByRole("button", { name: "Preparar downloads" });
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(submit);

  expect(await screen.findByText("O YouTube bloqueou a conexão do servidor de download.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "YouTube Studio" })).toHaveAttribute("href", "https://studio.youtube.com/");
  const link = await screen.findByRole("link", { name: "Baixar MP4" });
  expect(link).toHaveAttribute("download", "youtube-jNQXAC9IVRw.mp4");
  expect(link).toHaveAttribute("href", "blob:download");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  unmount();
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:download");
});
