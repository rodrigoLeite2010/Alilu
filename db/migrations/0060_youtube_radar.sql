create table youtube_radar_channels (
  radar_id uuid primary key references video_queues(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  channel_id text not null unique,
  channel_title text not null,
  refresh_token_encrypted text not null,
  needs_reconnect boolean not null default false
);

create table youtube_radar_jobs (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references youtube_radar_channels(radar_id) on delete cascade,
  source_video_id text not null,
  title text,
  caption text,
  visibility text not null check (visibility in ('private', 'unlisted', 'public')),
  made_for_kids boolean not null,
  status text not null default 'QUEUED' check (status in ('QUEUED', 'RUNNING', 'PUBLISHED', 'FAILED')),
  publish_now boolean not null default false,
  lock_token uuid,
  lock_until timestamptz,
  started_at timestamptz,
  slot_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  upload_url_encrypted text,
  upload_size integer,
  upload_sha256 text,
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  published_video_id text,
  published_visibility text,
  error_message text,
  unique (radar_id, source_video_id)
);

create unique index youtube_radar_one_running on youtube_radar_jobs(radar_id) where status = 'RUNNING';
create unique index youtube_radar_one_publication_per_slot on youtube_radar_jobs(radar_id, slot_at)
  where slot_at is not null and status in ('RUNNING', 'PUBLISHED');
create index youtube_radar_pending on youtube_radar_jobs(radar_id, created_at, id) where status in ('QUEUED', 'RUNNING');
