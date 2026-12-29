import "server-only";
import { getDb } from "@/lib/db/client";
import { normalizeAutoEditSettings, type AutoEditSettings } from "./auto-edit-config";

/** Banco das configurações de edição automática. Toda consulta filtra por user_id (o dono nunca vem do frontend). */

export interface AutoEditLogo {
  storageUrl: string;
  contentType: string;
  fileName: string;
}

export interface AutoEditRecord {
  settings: AutoEditSettings;
  logo: AutoEditLogo | null;
}

function mapRow(row: Record<string, unknown> | undefined): AutoEditRecord {
  return {
    settings: normalizeAutoEditSettings(row && {
      partCount: Number(row.part_count),
      autoProcess: row.auto_process,
      numbering: row.numbering,
      logo: row.logo_settings,
    }),
    logo: row?.logo_storage_url ? {
      storageUrl: row.logo_storage_url as string,
      contentType: row.logo_content_type as string,
      fileName: row.logo_file_name as string,
    } : null,
  };
}

export async function getAutoEditRecord(userId: string): Promise<AutoEditRecord> {
  const [row] = await getDb()`select * from video_auto_edit_settings where user_id = ${userId}`;
  return mapRow(row);
}

export async function saveAutoEditSettings(userId: string, settings: AutoEditSettings): Promise<AutoEditRecord> {
  const [row] = await getDb()`
    insert into video_auto_edit_settings (user_id, part_count, auto_process, numbering, logo_settings)
    values (${userId}, ${settings.partCount}, ${settings.autoProcess}, ${JSON.stringify(settings.numbering)}::jsonb, ${JSON.stringify(settings.logo)}::jsonb)
    on conflict (user_id) do update set
      part_count = excluded.part_count,
      auto_process = excluded.auto_process,
      numbering = excluded.numbering,
      logo_settings = excluded.logo_settings,
      updated_at = now()
    returning *
  `;
  return mapRow(row);
}

/** Troca ou remove (null) o logotipo. Devolve a URL anterior, para apagar o arquivo antigo. */
export async function replaceAutoEditLogo(userId: string, logo: AutoEditLogo | null): Promise<string | null> {
  const db = getDb();
  const previous = await getAutoEditRecord(userId);
  await db`
    insert into video_auto_edit_settings (user_id, logo_storage_url, logo_content_type, logo_file_name)
    values (${userId}, ${logo?.storageUrl ?? null}, ${logo?.contentType ?? null}, ${logo?.fileName ?? null})
    on conflict (user_id) do update set
      logo_storage_url = excluded.logo_storage_url,
      logo_content_type = excluded.logo_content_type,
      logo_file_name = excluded.logo_file_name,
      updated_at = now()
  `;
  return previous.logo?.storageUrl ?? null;
}

/** Volta ao padrão apagando a linha. Devolve a URL do logotipo que existia. */
export async function deleteAutoEditSettings(userId: string): Promise<string | null> {
  const [row] = await getDb()`delete from video_auto_edit_settings where user_id = ${userId} returning *`;
  return mapRow(row).logo?.storageUrl ?? null;
}
