-- Oculta o item da lista do Radar e preserva sua publicação e deduplicação.
alter table video_queue_items add column if not exists removed_from_radar_at timestamptz;
