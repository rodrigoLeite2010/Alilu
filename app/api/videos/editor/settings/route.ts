import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { defaultAutoEditSettings, type AutoEditSettingsDto } from "@/lib/videos/auto-edit/auto-edit-config";
import { getAutoEditSettings, restoreAutoEditDefaults, updateAutoEditSettings } from "@/lib/videos/auto-edit/auto-edit-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(event: string, error: unknown, message: string) {
  console.error(JSON.stringify({ scope: "video-auto-edit", event, message: error instanceof Error ? error.message : String(error) }));
  return NextResponse.json({ error: message }, { status: 500 });
}

const unauthorized = () => NextResponse.json({ error: "Entre na sua conta para salvar as configurações." }, { status: 401 });

/** Configurações de edição automática do usuário da sessão. Sem login, devolve os padrões (o editor é público). */
export async function GET(): Promise<NextResponse> {
  try {
    const userId = (await auth())?.user?.id;
    if (!userId) {
      return NextResponse.json({ authenticated: false, settings: defaultAutoEditSettings, logoFileName: null } satisfies AutoEditSettingsDto);
    }
    return NextResponse.json(await getAutoEditSettings(userId));
  } catch (error) {
    return failure("load_failed", error, "Não foi possível carregar suas configurações.");
  }
}

export async function PUT(request: Request): Promise<NextResponse> {
  const userId = (await auth())?.user?.id;
  if (!userId) return unauthorized();
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Configurações inválidas." }, { status: 400 });
  }
  try {
    return NextResponse.json(await updateAutoEditSettings(userId, body));
  } catch (error) {
    return failure("save_failed", error, "Não foi possível salvar as configurações.");
  }
}

/** Restaura as configurações padrão (e apaga o logotipo salvo). */
export async function DELETE(): Promise<NextResponse> {
  const userId = (await auth())?.user?.id;
  if (!userId) return unauthorized();
  try {
    return NextResponse.json(await restoreAutoEditDefaults(userId));
  } catch (error) {
    return failure("restore_failed", error, "Não foi possível restaurar as configurações.");
  }
}
