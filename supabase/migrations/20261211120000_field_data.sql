-- Field data from Ocean Sentinel feeds UAEAngler:
--  * spot_photos       — anglers' pictures of fishing spots, shown after review
--  * species_reports   — fish identified that are not in our species list, or
--                        that are known to be non-native (possible invasive)
--  * discovered_species— species confirmed by an admin from those reports
--  * catches.spot_key  — the known spot a catch was made at (set by the server)
--  * spot_contributions.source — 'catch_cluster' for spots found from catches

-- ── Spot photos ───────────────────────────────────────────────────────────
create table if not exists public.spot_photos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  spot_key    text not null check (spot_key ~ '^[a-z0-9-]{2,80}$'),
  spot_name   text not null check (char_length(spot_name) between 2 and 80),
  latitude    double precision check (latitude between 22 and 26.6),
  longitude   double precision check (longitude between 51 and 56.9),
  photo_url   text not null check (char_length(photo_url) <= 500),
  storage_path text,
  caption     text check (char_length(caption) <= 200),
  source      text not null default 'app' check (source in ('app', 'web')),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  ai_check    jsonb,
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists spot_photos_spot_ix on public.spot_photos (spot_key, status);
create index if not exists spot_photos_status_ix on public.spot_photos (status, created_at);
create index if not exists spot_photos_user_ix on public.spot_photos (user_id, created_at);

alter table public.spot_photos enable row level security;
revoke all on public.spot_photos from anon, authenticated;
grant select on public.spot_photos to anon, authenticated;
grant all on public.spot_photos to service_role;

-- Uploads go through /api/spot-photos (service role), so members only read.
drop policy if exists spot_photos_public_read on public.spot_photos;
create policy spot_photos_public_read on public.spot_photos for select to anon, authenticated
  using (status = 'approved');
drop policy if exists spot_photos_own_read on public.spot_photos;
create policy spot_photos_own_read on public.spot_photos for select to authenticated
  using (user_id = auth.uid());

-- ── Species reports (private) ─────────────────────────────────────────────
create table if not exists public.species_reports (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  catch_id          uuid references public.catches(id) on delete set null,
  identify_audit_id uuid references public.identify_audits(id) on delete set null,
  species           text not null check (char_length(species) between 2 and 120),
  scientific_name   text not null check (char_length(scientific_name) between 3 and 120),
  family            text check (char_length(family) <= 80),
  confidence_pct    numeric(4,3) check (confidence_pct between 0 and 1),
  photo_url         text check (char_length(photo_url) <= 500),
  latitude          double precision check (latitude between -90 and 90),
  longitude         double precision check (longitude between -180 and 180),
  kind              text not null check (kind in ('new_to_database', 'possible_invasive')),
  ai_assessment     jsonb,
  status            text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  review_note       text,
  reviewed_by       uuid references public.profiles(id),
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists species_reports_status_ix on public.species_reports (status, created_at);
create index if not exists species_reports_user_sci_ix on public.species_reports (user_id, lower(scientific_name), created_at);
create index if not exists species_reports_audit_ix on public.species_reports (identify_audit_id);

alter table public.species_reports enable row level security;
revoke all on public.species_reports from anon, authenticated;
grant select on public.species_reports to authenticated;
grant all on public.species_reports to service_role;

drop policy if exists species_reports_own_read on public.species_reports;
create policy species_reports_own_read on public.species_reports for select to authenticated
  using (user_id = auth.uid());

-- ── Discovered species (public) ───────────────────────────────────────────
create table if not exists public.discovered_species (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  name             text not null check (char_length(name) between 2 and 120),
  scientific_name  text not null check (char_length(scientific_name) between 3 and 120),
  family           text check (char_length(family) <= 80),
  status           text not null check (status in ('native', 'introduced', 'invasive')),
  description      text check (char_length(description) <= 2000),
  photo_url        text check (char_length(photo_url) <= 500),
  first_report_id  uuid references public.species_reports(id) on delete set null,
  first_seen_at    timestamptz not null default now(),
  emirate          text check (char_length(emirate) <= 40),
  created_at       timestamptz not null default now()
);
create unique index if not exists discovered_species_sci_ux on public.discovered_species (lower(scientific_name));

alter table public.discovered_species enable row level security;
revoke all on public.discovered_species from anon, authenticated;
grant select on public.discovered_species to anon, authenticated;
grant all on public.discovered_species to service_role;

drop policy if exists discovered_species_public_read on public.discovered_species;
create policy discovered_species_public_read on public.discovered_species for select to anon, authenticated
  using (true);

-- ── Catches: the known spot they were made at ─────────────────────────────
alter table public.catches add column if not exists spot_key text;
create index if not exists catches_spot_key_ix on public.catches (spot_key, caught_at) where spot_key is not null;
create index if not exists catches_recent_geo_ix on public.catches (caught_at) where latitude is not null and longitude is not null;

-- ── Spot candidates found from clusters of catches ────────────────────────
alter table public.spot_contributions add column if not exists source text not null default 'user';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'spot_contributions_source_check') then
    alter table public.spot_contributions add constraint spot_contributions_source_check check (source in ('user', 'catch_cluster'));
  end if;
end $$;

-- ── Storage for spot photos ───────────────────────────────────────────────
-- Public bucket: files are only linked from the site once approved, and the
-- names are random. Writes happen only through the service role.
insert into storage.buckets (id, name, public)
values ('spot-photos', 'spot-photos', true)
on conflict (id) do update set public = true;

-- No select policy on storage.objects: public URLs work without one, and
-- leaving it out stops anyone listing photos that are still waiting for review.
drop policy if exists "Anyone can view spot photos" on storage.objects;
