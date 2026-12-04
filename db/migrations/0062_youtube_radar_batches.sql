create table youtube_radar_upload_pauses (
  scope_key text primary key,
  retry_at timestamptz not null,
  reason text not null
);

alter table youtube_radar_jobs
  add column split_long_video boolean not null default false,
  add column part_number integer not null default 1 check (part_number >= 1),
  add column part_count integer not null default 1 check (part_count >= part_number),
  add column part_start integer,
  add column part_end integer,
  add constraint youtube_radar_valid_part check (
    (part_number = 1 and part_count = 1 and part_start is null and part_end is null) or
    (part_count > 1 and part_start is not null and part_end is not null and part_start >= 0 and part_end > part_start)
  );

alter table youtube_radar_jobs drop constraint youtube_radar_jobs_radar_id_source_video_id_key;
alter table youtube_radar_jobs add unique (radar_id, source_video_id, part_number);
