import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { MAX_LOGO_BYTES } from "@/lib/videos/auto-edit/auto-edit-config";
import { AutoEditValidationError, readAutoEditLogo, removeAutoEditLogo, saveAutoEditLogo } from "@/lib/videos/auto-edit/auto-edit-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(event: string, error: unknown, message: string) {
  console.error(JSON.stringify({ scope: "video-auto-edit", event, message: error instanceof Error ? error.message : String(error) }));
  return NextResponse.json({ error: message }, { status: 500 });
}

const unauthorized = () => NextResponse.json({ error: "Entre na sua conta para salvar o logo." }, { status: 401 });

/**
 * Logotipo salvo, sempre o do usuário da sessão. Passa pelo servidor (em vez
 * de expor a URL do Blob) para respeitar o login e para o canvas do editor
 * poder ler os pixels sem depender de CORS.
 */
export async function GET(): Promise<Response> {
  const userId = (await auth())?.user?.id;
  if (!userId) return unauthorized();
  try {
    const logo = await readAutoEditLogo(userId);
    if (!logo) return NextResponse.json({ error: "Nenhum logo salvo." }, { status: 404 });
    return new Response(logo.body, {
      headers: { "Content-Type": logo.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    return failure("logo_read_failed", error, "Não foi possível carregar o logo salvo.");
  }
}

export async function PUT(request: Request): Promise<Response> {
  const userId = (await auth())?.user?.id;
  if (!userId) return unauthorized();
  if (Number(request.headers.get("content-length")) > MAX_LOGO_BYTES + 4096) {
    return NextResponse.json({ error: "O logo pode ter até 4 MB." }, { status: 413 });
  }
  const file = (await request.formData().catch(() => null))?.get("logo");
  if (!(file instanceof File)) return NextResponse.json({ error: "Envie o arquivo do logo." }, { status: 400 });
  try {
    await saveAutoEditLogo(userId, file);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof AutoEditValidationError) return NextResponse.json({ error: error.message }, { status: 400 });
    return failure("logo_save_failed", error, "Não foi possível salvar o logo.");
  }
}

export async function DELETE(): Promise<Response> {
  const userId = (await auth())?.user?.id;
  if (!userId) return unauthorized();
  try {
    await removeAutoEditLogo(userId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure("logo_delete_failed", error, "Não foi possível remover o logo salvo.");
  }
}
