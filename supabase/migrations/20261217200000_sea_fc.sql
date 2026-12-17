-- Copernicus Marine sea forecast per fishing spot (2026-12-17).
-- Written 4 times a day by the GitHub Actions job scripts/sea/sea_data.py
-- (free Copernicus Marine Service data: global wave and physics forecasts,
-- 1/12°). sea_points holds each spot and the model cell used for it (the
-- nearest sea cell within ~16 km; null when the spot is too sheltered for
-- the grid). sea_fc holds the hourly values for the next 7 days. Each run
-- replaces the previous one. Public data: anyone may read.

create table if not exists public.sea_points (
  spot        text primary key,
  latitude    double precision not null,
  longitude   double precision not null,
  wave_lat    double precision,
  wave_lon    double precision,
  phy_lat     double precision,
  phy_lon     double precision,
  issued_at   timestamptz not null
);
create index if not exists sea_points_pos_ix on public.sea_points (latitude, longitude);

create table if not exists public.sea_fc (
  spot          text not null references public.sea_points(spot) on delete cascade,
  valid_time    timestamptz not null,
  wave_m        real,   -- significant wave height (VHM0)
  swell_m       real,   -- primary swell height (VHM0_SW1)
  wave_period_s real,   -- peak period (VTPK)
  wave_dir      real,   -- mean direction waves come from, degrees (VMDR)
  sst_c         real,   -- sea surface temperature (thetao, top level)
  current_kn    real,   -- surface current incl. tide (utotal, vtotal)
  current_dir   real,   -- direction the current flows toward, degrees
  sea_level_m   real,   -- total sea level incl. tide (total_sea_level)
  primary key (spot, valid_time)
);

alter table public.sea_points enable row level security;
alter table public.sea_fc enable row level security;
drop policy if exists "Anyone reads sea points" on public.sea_points;
create policy "Anyone reads sea points" on public.sea_points for select using (true);
drop policy if exists "Anyone reads sea forecast" on public.sea_fc;
create policy "Anyone reads sea forecast" on public.sea_fc for select using (true);
