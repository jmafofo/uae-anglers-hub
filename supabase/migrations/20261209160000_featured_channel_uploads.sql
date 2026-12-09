-- Follow featured channels: the home page shows each channel's newest uploads.
set lock_timeout = '5s';
begin;
alter table public.featured_videos
  add column channel_id text check (channel_id ~ '^UC[A-Za-z0-9_-]{22}$');

-- The channels UAEAngler chose at launch.
update public.featured_videos f set channel_id = c.channel_id
from (values
  ('W4-Vie4zJ9g', 'UCdLx8-7VSU97c1KFXq0s9WQ'), -- Mallu Anglers AUH
  ('cvph20t40zc', 'UCAHFWpq9wWjTAsZtwjOx5Gw'), -- Almheiri
  ('DxmekXHELUI', 'UCkkDejMqm4Q6XixDjsJ-moQ'), -- The Angler's Tales
  ('q0hxf5yMiA0', 'UC3PnrzA0nltSafOmDAZ84GQ')  -- Ashfaq Fishing
) as c(video_id, channel_id)
where f.video_id = c.video_id and f.user_id is null;
commit;
notify pgrst, 'reload schema';
