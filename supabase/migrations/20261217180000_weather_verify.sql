-- Forecast verification (2026-12-17).
-- Hourly airport weather reports (METAR) from the 7 coastal UAE airports,
-- and the forecasts we would have shown for the same points (Open-Meteo:
-- the default blend the app uses, ECMWF IFS, ECMWF AIFS and GFS), saved at
-- 06:05 and 18:05 UAE. weather_verify_daily scores each model by lead time,
-- so we learn which model is right for UAE coastal wind before building the
-- new forecast pipeline. Airports are inland of the sea, so this checks
-- coastal wind, gusts, temperature and pressure, not waves.
-- Service role only.

create table if not exists public.weather_obs (
  station       text not null,
  obs_time      timestamptz not null,
  wind_dir      int,            -- degrees; null when variable
  wind_kt       real,
  gust_kt       real,
  temp_c        real,
  dewpoint_c    real,
  pressure_hpa  real,
  visibility    text,
  raw           text,
  primary key (station, obs_time)
);

create table if not exists public.weather_fc (
  station       text not null,
  model         text not null,
  issued_at     timestamptz not null,
  valid_time    timestamptz not null,
  lead_h        int not null,
  wind_kt       real,
  gust_kt       real,
  temp_c        real,
  dewpoint_c    real,
  pressure_hpa  real,
  primary key (station, model, issued_at, valid_time)
);
create index if not exists weather_fc_valid_ix on public.weather_fc (station, valid_time);

alter table public.weather_obs enable row level security;
alter table public.weather_fc enable row level security;

-- Daily scores per model and lead band. Wind in km/h for readability
-- (1 kt = 1.852 km/h); "within_10" = share of hours within 10 km/h.
create or replace view public.weather_verify_daily
with (security_invoker = true) as
select
  (o.obs_time at time zone 'Asia/Dubai')::date as day,
  f.model,
  case when f.lead_h <= 24 then '0-24h' when f.lead_h <= 48 then '24-48h'
       when f.lead_h <= 72 then '48-72h' else '3-7d' end as lead,
  count(*) as hours,
  round((avg(abs(f.wind_kt - o.wind_kt)) * 1.852)::numeric, 1) as wind_mae_kmh,
  round((avg(f.wind_kt - o.wind_kt) * 1.852)::numeric, 1) as wind_bias_kmh,
  round(100.0 * avg(case when abs(f.wind_kt - o.wind_kt) * 1.852 <= 10 then 1 else 0 end)::numeric, 0) as wind_within_10_pct,
  round(avg(abs(f.temp_c - o.temp_c))::numeric, 1) as temp_mae_c,
  round(avg(abs(f.pressure_hpa - o.pressure_hpa))::numeric, 1) as pressure_mae_hpa
from public.weather_obs o
join public.weather_fc f on f.station = o.station and f.valid_time = o.obs_time
where o.wind_kt is not null and f.wind_kt is not null
group by 1, 2, 3;

revoke all on public.weather_verify_daily from anon, authenticated;
