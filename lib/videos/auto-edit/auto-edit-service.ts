import "server-only";
import { randomUUID } from "node:crypto";
import { del as deleteBlob, put } from "@vercel/blob";
import sharp from "sharp";
import { MAX_ORIGINAL_FILENAME_LENGTH } from "../config";
import { MAX_LOGO_BYTES, normalizeAutoEditSettings, type AutoEditSettingsDto } from "./auto-edit-config";
import {
  deleteAutoEditSettings,
  getAutoEditRecord,
  replaceAutoEditLogo,
  saveAutoEditSettings,
  type AutoEditRecord,
} from "./auto-edit-repository";

export class AutoEditValidationError extends Error {}

const LOGO_CONTENT_TYPES: Record<string, string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };

function toDto({ settings, logo }: AutoEditRecord): AutoEditSettingsDto {
  return { authenticated: true, settings, logoFileName: logo?.fileName ?? null };
}

async function removeLogoFile(url: string | null) {
  if (!url) return;
  await deleteBlob(url).catch((error: unknown) => {
    console.error(JSON.stringify({ scope: "video-auto-edit", event: "logo_delete_failed", message: error instanceof Error ? error.message : String(error) }));
  });
}

export async function getAutoEditSettings(userId: string) {
  return toDto(await getAutoEditRecord(userId));
}

export async function updateAutoEditSettings(userId: string, raw: unknown) {
  return toDto(await saveAutoEditSettings(userId, normalizeAutoEditSettings(raw)));
}

export async function restoreAutoEditDefaults(userId: string) {
  await removeLogoFile(await deleteAutoEditSettings(userId));
  return getAutoEditSettings(userId);
}

/** Valida o logotipo PELO CONTEÚDO (nunca pela extensão) e guarda o arquivo original, com a transparência. */
export async function saveAutoEditLogo(userId: string, file: File) {
  if (!file.size || file.size > MAX_LOGO_BYTES) throw new AutoEditValidationError("O logo pode ter até 4 MB.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const metadata = await sharp(buffer).metadata().catch(() => null);
  const contentType = LOGO_CONTENT_TYPES[metadata?.format ?? ""];
  if (!contentType) throw new AutoEditValidationError("O logo precisa ser uma imagem PNG, JPG ou WebP válida.");

  const blob = await put(`videos/auto-edit/${userId}/logo-${randomUUID()}.${metadata!.format}`, buffer, {
    access: "public",
    contentType,
    addRandomSuffix: false,
  });
  let previous: string | null;
  try {
    previous = await replaceAutoEditLogo(userId, {
      storageUrl: blob.url,
      contentType,
      fileName: file.name.slice(0, MAX_ORIGINAL_FILENAME_LENGTH) || "logo",
    });
  } catch (error) {
    await removeLogoFile(blob.url);
    throw error;
  }
  await removeLogoFile(previous);
}

export async function removeAutoEditLogo(userId: string) {
  await removeLogoFile(await replaceAutoEditLogo(userId, null));
}

/** Conteúdo do logotipo do próprio usuário. */
export async function readAutoEditLogo(userId: string): Promise<{ body: ReadableStream<Uint8Array>; contentType: string } | null> {
  const { logo } = await getAutoEditRecord(userId);
  if (!logo) return null;
  const response = await fetch(logo.storageUrl);
  if (!response.ok || !response.body) throw new Error(`Logo indisponível no Blob (status ${response.status}).`);
  return { body: response.body, contentType: logo.contentType };
}
