create table video_editor_speech_limits (
  user_id text primary key,
  calls integer not null default 1,
  window_start timestamptz not null default now()
);
