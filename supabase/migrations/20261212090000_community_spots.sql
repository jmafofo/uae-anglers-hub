-- Spots that anglers add: what a guide page needs, and the way in.
-- spots: the angler's own description and photo, and that text in the
--        other website languages (filled in when the spot is approved).
-- spot_contributions: how to get there, and where to leave the car or
--        launch the boat or kayak.

alter table public.spots add column if not exists description text;
alter table public.spots add column if not exists photo_url text;
alter table public.spots add column if not exists translations jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.spots add constraint spots_translations_object check (jsonb_typeof(translations) = 'object');
exception when duplicate_object then null; end $$;

alter table public.spot_contributions add column if not exists access_notes text;
alter table public.spot_contributions add column if not exists best_time text;
alter table public.spot_contributions add column if not exists parking_lat numeric(9,6);
alter table public.spot_contributions add column if not exists parking_lon numeric(9,6);
do $$ begin
  alter table public.spot_contributions add constraint spot_contributions_parking_pair
    check ((parking_lat is null) = (parking_lon is null));
exception when duplicate_object then null; end $$;
