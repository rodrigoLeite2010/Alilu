// @vitest-environment node
// Configurações de edição automática contra Postgres real (PGlite): dono =
// sessão, persistência, correção de valores inválidos, logotipo e padrões.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { createTestDb, type TestDb } from "../helpers/pglite-db";

let db: TestDb;
let sessionUser: string | null = null;
const put = vi.fn();
const del = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ getDb: () => db.sql }));
vi.mock("@/auth", () => ({ auth: async () => sessionUser ? { user: { id: sessionUser } } : null }));
vi.mock("@vercel/blob", () => ({ put: (...args: unknown[]) => put(...args), del: (...args: unknown[]) => del(...args) }));

const settingsRoute = await import("@/app/api/videos/editor/settings/route");
const logoRoute = await import("@/app/api/videos/editor/settings/logo/route");
const { defaultAutoEditSettings } = await import("@/lib/videos/auto-edit/auto-edit-config");

async function login(name: string) {
  const [user] = await db.sql`insert into users (email) values (${`${name}@example.com`}) on conflict (email) do update set email = excluded.email returning id`;
  sessionUser = user.id as string;
}

const load = async () => (await settingsRoute.GET()).json();
const save = (body: unknown) => settingsRoute.PUT(new Request("http://localhost/api/videos/editor/settings", { method: "PUT", body: JSON.stringify(body) }));
function sendLogo(bytes: Uint8Array | string, name = "logo.png") {
  const form = new FormData();
  form.set("logo", new File([bytes as BlobPart], name, { type: "image/png" }));
  return logoRoute.PUT(new Request("http://localhost/api/videos/editor/settings/logo", { method: "PUT", body: form }));
}
const png = async () => new Uint8Array(await sharp({ create: { width: 8, height: 4, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0.5 } } }).png().toBuffer());

beforeEach(async () => {
  db = await createTestDb();
  sessionUser = null;
  let count = 0;
  put.mockReset().mockImplementation(async (path: string) => ({ url: `https://x.public.blob.vercel-storage.com/${path}?${++count}` }));
  del.mockReset().mockResolvedValue(undefined);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await db.close();
});

describe("configurações de edição automática", () => {
  it("sem login devolve os padrões e não grava nada", async () => {
    expect(await load()).toEqual({ authenticated: false, settings: defaultAutoEditSettings, logoFileName: null });
    expect((await save({ partCount: 3 })).status).toBe(401);
    expect((await settingsRoute.DELETE()).status).toBe(401);
    expect((await sendLogo(await png())).status).toBe(401);
    expect((await logoRoute.GET()).status).toBe(401);
    expect((await logoRoute.DELETE()).status).toBe(401);
    expect(await db.sql`select * from video_auto_edit_settings`).toHaveLength(0);
  });

  it("guarda as configurações por usuário, sem misturar contas", async () => {
    const chosen = {
      partCount: 7,
      autoProcess: true,
      numbering: { ...defaultAutoEditSettings.numbering, fontId: "serif", size: 11, color: "#ffcc00", background: "#112233", opacity: 0.7, position: "bottom-left", marginX: 12, enabled: false },
      logo: { placement: { alignX: 1, alignY: 0.9, scale: 0.35 }, opacity: 0.6, visible: false },
    };
    await login("ana");
    expect((await save(chosen)).status).toBe(200);
    expect(await load()).toEqual({ authenticated: true, settings: chosen, logoFileName: null });

    await login("bia");
    expect((await load()).settings).toEqual(defaultAutoEditSettings);
    await save({ ...chosen, partCount: 2 });

    await login("ana");
    expect((await load()).settings).toEqual(chosen);
  });

  it("corrige valores fora do limite e recusa corpo inválido", async () => {
    await login("ana");
    const response = await save({ partCount: 999, numbering: { color: "red;", fontId: "x", position: "toString", size: -1 }, logo: { placement: "constructor", opacity: 0 } });
    expect((await response.json()).settings).toEqual({
      ...defaultAutoEditSettings,
      partCount: 50,
      numbering: { ...defaultAutoEditSettings.numbering, size: 3 },
      logo: { ...defaultAutoEditSettings.logo, opacity: 0.1 },
    });
    expect((await save([1])).status).toBe(400);
  });

  it("guarda o logotipo original, troca apagando o anterior e entrega só ao dono", async () => {
    await login("ana");
    await save({ partCount: 4 });
    const bytes = await png();
    expect((await sendLogo(bytes, "marca.png")).status).toBe(204);
    const [path, stored, options] = put.mock.calls[0];
    expect(path).toMatch(new RegExp(`^videos/auto-edit/${sessionUser}/logo-[\\w-]+\\.png$`));
    expect(new Uint8Array(stored)).toEqual(bytes);
    expect(options).toMatchObject({ contentType: "image/png" });
    expect(await load()).toMatchObject({ logoFileName: "marca.png", settings: { partCount: 4 } });

    const firstUrl = (await put.mock.results[0].value).url;
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => new Response(bytes as BodyInit));
    vi.stubGlobal("fetch", fetchMock);
    const read = await logoRoute.GET();
    expect(fetchMock.mock.calls[0][0]).toBe(firstUrl);
    expect(read.headers.get("Cache-Control")).toContain("private");
    expect(new Uint8Array(await read.arrayBuffer())).toEqual(bytes);

    await sendLogo(bytes, "nova.png");
    expect(del).toHaveBeenCalledExactlyOnceWith(firstUrl);

    await login("bia");
    expect((await logoRoute.GET()).status).toBe(404);
  });

  it("recusa arquivo que não é imagem, mesmo com extensão de imagem", async () => {
    await login("ana");
    expect((await sendLogo("<svg xmlns='http://www.w3.org/2000/svg'/>", "logo.png")).status).toBe(400);
    expect((await sendLogo("texto", "logo.png")).status).toBe(400);
    expect(put).not.toHaveBeenCalled();
  });

  it("não deixa arquivo órfão quando o banco falha", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await login("ana");
    await db.pg.exec("drop table video_auto_edit_settings");
    expect((await sendLogo(await png())).status).toBe(500);
    expect(del).toHaveBeenCalledExactlyOnceWith((await put.mock.results[0].value).url);
  });

  it("restaura os padrões e apaga o logotipo", async () => {
    await login("ana");
    await save({ partCount: 9, autoProcess: true });
    await sendLogo(await png());
    const response = await settingsRoute.DELETE();
    expect(await response.json()).toEqual({ authenticated: true, settings: defaultAutoEditSettings, logoFileName: null });
    expect(del).toHaveBeenCalledOnce();
  });
});
