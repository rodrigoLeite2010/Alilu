-- Integração com o TikTok (Content Posting API oficial + Login Kit).
--
-- O TikTok entra como MAIS UM destino de uma publicação do Alilu, ao lado
-- do Instagram e das Páginas do Facebook, reaproveitando:
--   * instagram_posts / instagram_post_items / instagram_media (o mesmo
--     vídeo no Vercel Blob, enviado uma única vez);
--   * social_publication_destinations (status, lock, tentativas e ids
--     externos POR REDE — uma falha no TikTok nunca reabre/republica o
--     Instagram nem o Facebook);
--   * social_publication_attempts (auditoria);
--   * o MESMO cron /api/cron/instagram-publish (nenhum cron novo).
--
-- Migração ADITIVA e segura para produção:
--   * nenhuma linha existente é apagada ou alterada;
--   * as constraints de plataforma/status são apenas AMPLIADAS (todos os
--     valores antigos continuam válidos);
--   * tabelas novas nascem vazias.

-- 1) Contas TikTok conectadas. Cada usuário Alilu guarda os PRÓPRIOS
--    tokens (obtidos pelo próprio login OAuth), cifrados com a mesma chave
--    dos tokens do Instagram/Facebook (INSTAGRAM_TOKEN_ENCRYPTION_KEY).
--    Unicidade (user_id, open_id): a mesma conta TikTok conectada por duas
--    pessoas nunca usa o token da outra.
create table if not exists tiktok_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  -- Identificador do usuário TikTok para ESTE app (open_id do OAuth).
  open_id text not null,
  union_id text,
  display_name text,
  username text,
  avatar_url text,
  -- null = desconectada (tokens apagados ao desconectar).
  access_token_encrypted text,
  access_token_expires_at timestamptz,
  refresh_token_encrypted text,
  refresh_token_expires_at timestamptz,
  -- Escopos CONCEDIDOS (separados por vírgula, como o TikTok devolve).
  scopes text,
  status text not null default 'connected'
    check (status in ('connected', 'needs_reconnect', 'revoked')),
  last_error_sanitized text,
  last_checked_at timestamptz,
  last_refreshed_at timestamptz,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tiktok_accounts_user_open_id_unique unique (user_id, open_id)
);

create index if not exists tiktok_accounts_user_idx on tiktok_accounts (user_id);
-- Webhook authorization.removed chega só com o open_id.
create index if not exists tiktok_accounts_open_id_idx on tiktok_accounts (open_id);

-- 2) Tentativas OAuth do TikTok (CSRF). Só o SHA-256 do state é guardado;
--    uso ÚNICO (consumed_at) e expiração curta.
create table if not exists tiktok_oauth_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  state_hash text not null unique,
  return_to text,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists tiktok_oauth_states_user_idx on tiktok_oauth_states (user_id, created_at desc);

-- 3) Destinos: a plataforma 'tiktok' passa a ser aceita.
alter table social_publication_destinations
  drop constraint if exists social_publication_destinations_platform_check;
alter table social_publication_destinations
  add constraint social_publication_destinations_platform_check
  check (platform in ('facebook', 'tiktok'));

-- Novos status (somente TikTok os usa):
--   SENT_TO_INBOX  = "Enviado ao TikTok": o vídeo chegou à caixa de entrada
--                    do app TikTok e a pessoa ainda precisa FINALIZAR lá
--                    (modalidade "Enviar para finalizar no TikTok");
--   AWAITING_USER  = "Aguardando confirmação do usuário": as configurações
--                    consentidas deixaram de ser válidas (ex.: a opção de
--                    privacidade escolhida não existe mais na conta) e o
--                    Alilu NÃO publica sem nova confirmação explícita.
alter table social_publication_destinations
  drop constraint if exists social_publication_destinations_status_check;
alter table social_publication_destinations
  add constraint social_publication_destinations_status_check
  check (status in (
    'SCHEDULED', 'PROCESSING', 'PUBLISHED', 'FAILED', 'CANCELLED', 'NEEDS_REVIEW',
    'SENT_TO_INBOX', 'AWAITING_USER'
  ));

-- Conta TikTok do destino (mesmo papel de facebook_page_ref).
alter table social_publication_destinations
  add column if not exists tiktok_account_ref uuid references tiktok_accounts (id) on delete set null;

-- Configurações de publicação ESPECÍFICAS da rede, escolhidas e
-- consentidas pela pessoa (TikTok: modalidade, privacidade, comentários,
-- Dueto, Costura, divulgação comercial, conteúdo gerado por IA). Nunca
-- contém token.
alter table social_publication_destinations
  add column if not exists platform_settings jsonb;

-- Momento do consentimento explícito para publicar com essas configurações.
alter table social_publication_destinations
  add column if not exists consent_recorded_at timestamptz;

-- Estado técnico do envio em partes (FILE_UPLOAD): bytes já enviados e a
-- URL de upload CIFRADA (válida por 1 h). Nunca exposto às telas.
alter table social_publication_destinations
  add column if not exists transfer_state jsonb;

create index if not exists social_publication_destinations_tiktok_account_idx
  on social_publication_destinations (tiktok_account_ref)
  where tiktok_account_ref is not null;

-- Webhooks do TikTok chegam com o publish_id (guardado em external_upload_id).
create index if not exists social_publication_destinations_external_upload_idx
  on social_publication_destinations (platform, external_upload_id)
  where external_upload_id is not null;

-- O agendador passa a filtrar por plataforma (TikTok só quando habilitado).
create index if not exists social_publication_destinations_platform_scheduler_idx
  on social_publication_destinations (platform, status, next_attempt_at);
