import { normalizeAutoEditSettings, type AutoEditSettings, type AutoEditSettingsDto } from "./auto-edit-config";

const SETTINGS_URL = "/api/videos/editor/settings";
const LOGO_URL = `${SETTINGS_URL}/logo`;

export class AutoEditSettingsError extends Error {
  constructor(message: string, readonly needsLogin = false) {
    super(message);
  }
}

async function request(url: string, options?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...options });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new AutoEditSettingsError(data?.error || "Não foi possível acessar suas configurações.", response.status === 401);
  }
  return response;
}

/** Configurações e arquivo do logotipo salvos. Se um dos dois falhar, a carga inteira falha. */
export async function loadAutoEdit() {
  const data: AutoEditSettingsDto = await (await request(SETTINGS_URL)).json();
  let logo: File | undefined;
  if (data.logoFileName) {
    const blob = await (await request(LOGO_URL)).blob();
    logo = new File([blob], data.logoFileName, { type: blob.type });
  }
  return { authenticated: data.authenticated, settings: normalizeAutoEditSettings(data.settings), logo };
}

/** `keepalive`: o envio termina mesmo se a página for fechada logo depois. */
export async function saveAutoEdit(settings: AutoEditSettings) {
  await request(SETTINGS_URL, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings), keepalive: true,
  });
}

export async function restoreAutoEdit() {
  await request(SETTINGS_URL, { method: "DELETE" });
}

export async function saveAutoEditLogoFile(file: File) {
  const form = new FormData();
  form.set("logo", file);
  await request(LOGO_URL, { method: "PUT", body: form });
}

export async function deleteAutoEditLogoFile() {
  await request(LOGO_URL, { method: "DELETE" });
}
