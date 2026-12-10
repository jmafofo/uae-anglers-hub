-- "Go fishing" alerts: an angler follows spots, and the evening before a
-- strong biting window we send one push for their best followed spot.
create table if not exists public.spot_alerts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  spot_key    text not null check (spot_key ~ '^[a-z0-9-]{2,80}$'),
  name        text not null check (char_length(name) between 2 and 80),
  latitude    double precision not null check (latitude between 22 and 26.6),
  longitude   double precision not null check (longitude between 51 and 56.9),
  last_sent_for date,
  created_at  timestamptz not null default now(),
  unique (user_id, spot_key)
);
create index if not exists spot_alerts_user_ix on public.spot_alerts (user_id);

alter table public.spot_alerts enable row level security;
revoke all on public.spot_alerts from anon;
grant select, insert, delete on public.spot_alerts to authenticated;
grant all on public.spot_alerts to service_role;

drop policy if exists spot_alerts_own_read on public.spot_alerts;
create policy spot_alerts_own_read on public.spot_alerts for select to authenticated using (user_id = auth.uid());
drop policy if exists spot_alerts_own_insert on public.spot_alerts;
create policy spot_alerts_own_insert on public.spot_alerts for insert to authenticated
  with check (user_id = auth.uid() and (select count(*) from public.spot_alerts a where a.user_id = auth.uid()) < 10);
drop policy if exists spot_alerts_own_delete on public.spot_alerts;
create policy spot_alerts_own_delete on public.spot_alerts for delete to authenticated using (user_id = auth.uid());
