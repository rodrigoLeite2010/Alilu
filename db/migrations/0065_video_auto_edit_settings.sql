-- Editor de vídeo: "Configurações de edição automática", uma linha por
-- usuário do Alilu. ADITIVA: nada existente muda.
--   * part_count / auto_process: divisão em partes e processamento ao importar;
--   * numbering: texto "Parte N" (fonte, tamanho, cores, contorno, posição...);
--   * logo_settings: posição, tamanho, opacidade e visibilidade do logotipo;
--   * logo_*: arquivo do logotipo no Vercel Blob (null = sem logotipo).
-- O JSON é sempre normalizado no servidor (lib/videos/auto-edit/auto-edit-config.ts).
create table if not exists video_auto_edit_settings (
  user_id uuid primary key references users (id) on delete cascade,
  part_count int not null default 5 check (part_count between 1 and 50),
  auto_process boolean not null default false,
  numbering jsonb not null default '{}'::jsonb,
  logo_settings jsonb not null default '{}'::jsonb,
  logo_storage_url text,
  logo_content_type text,
  logo_file_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
