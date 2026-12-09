// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/videos/editor/speech/route";

vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "test-user" } }) }));
vi.mock("@/lib/db/client", () => ({ getDb: () => async () => [{ user_id: "test-user" }] }));

const inputFileUrl = "https://v3.fal.media/files/test/trecho.wav";
const uploadUrl = "https://v3.fal.media/upload/test";
const narrationUrl = "https://v3b.fal.media/files/test/narracao.wav";
const requestId = "9564d003-6b28-4d08-9b6c-5fda705c0947";

function wav() {
  const bytes = Buffer.alloc(44 + 32_000);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(16_000, 24);
  bytes.writeUInt32LE(32_000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(32_000, 40);
  return new Uint8Array(bytes);
}

function post(action: "transcribe" | "narrate", body: FormData) {
  return POST(new Request(`http://localhost/api/videos/editor/speech?action=${action}`, { method: "POST", body }));
}

function mockProvider(result: Response) {
  const fetch = vi.fn(async (url: string | URL, options?: RequestInit) => {
    const target = new URL(url);
    if (target.pathname.endsWith("/storage/upload/initiate")) {
      expect(new Headers(options?.headers).get("x-fal-object-lifecycle")).toBeTruthy();
      return Response.json({ upload_url: uploadUrl, file_url: inputFileUrl });
    }
    if (target.href === uploadUrl) {
      const file = options?.body as File | undefined;
      expect(options?.method).toBe("PUT");
      expect(file?.name).toBe("trecho.wav");
      expect(file?.size).toBe(32_044);
      return new Response(null, { status: 204 });
    }
    if (target.pathname.endsWith("/status")) {
      return Response.json({ status: "COMPLETED", request_id: requestId });
    }
    if (target.pathname.endsWith(`/requests/${requestId}`)) return result;
    if (target.href === narrationUrl) return new Response(wav(), { headers: { "Content-Type": "audio/wav" } });
    if (target.hostname === "queue.fal.run") {
      return Response.json({ status: "IN_QUEUE", request_id: requestId });
    }
    throw new Error(`Unexpected fetch: ${target.hostname}${target.pathname}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

beforeEach(() => vi.stubEnv("FAL_KEY", "test-key"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("geração de legendas e narração", () => {
  it("envia um arquivo WAV temporário e transcreve a URL pela fila", async () => {
    const fetch = mockProvider(Response.json({ chunks: [{ text: " Olá, Brasil! ", timestamp: [0.1, null] }] }));
    const form = new FormData();
    form.set("audio", new Blob([wav()], { type: "audio/wav" }), "original.wav");

    const response = await post("transcribe", form);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ captions: [{ text: "Olá, Brasil!", start: 0.1, end: 1 }] });
    const submit = fetch.mock.calls.find(([url]) => new URL(url).pathname === "/fal-ai/wizper");
    expect(JSON.parse(String(submit?.[1]?.body))).toMatchObject({ audio_url: inputFileUrl, task: "transcribe" });
    expect(new Headers(submit?.[1]?.headers).get("x-fal-store-io")).toBe("0");
  });

  it("aguarda a fila com um texto de mais de mil caracteres e entrega o áudio gerado", async () => {
    const fetch = mockProvider(Response.json({ audio: { url: narrationUrl } }));
    const form = new FormData();
    const script = "A água do coco se forma dentro do fruto. ".repeat(25).trim();
    expect(script.length).toBeGreaterThan(1000);
    form.set("text", script);
    form.set("voice", "pm_alex");

    const response = await post("narrate", form);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("audio/wav");
    expect(await response.arrayBuffer()).toEqual(wav().buffer);
    const submit = fetch.mock.calls.find(([url]) => new URL(url).pathname === "/fal-ai/kokoro/brazilian-portuguese");
    expect(JSON.parse(String(submit?.[1]?.body))).toEqual({ prompt: script, voice: "pm_alex" });
    expect(new Headers(submit?.[1]?.headers).get("x-fal-request-start-timeout")).toBe("180");
    expect(fetch.mock.calls.some(([url]) => new URL(url).pathname === `/fal-ai/kokoro/requests/${requestId}`)).toBe(true);
  });

  it("distingue uma rejeição da narração e omite o texto do provedor nos logs", async () => {
    const providerMessage = "Texto particular enviado pelo usuário";
    mockProvider(Response.json({ detail: [{ loc: ["body", "prompt"], type: "value_error", msg: providerMessage }] }, { status: 422 }));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const form = new FormData();
    form.set("text", providerMessage);
    form.set("voice", "pf_dora");

    const response = await post("narrate", form);

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("recusou o texto") });
    expect(JSON.stringify(log.mock.calls)).not.toContain(providerMessage);
  });
});
