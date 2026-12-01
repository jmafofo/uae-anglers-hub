set lock_timeout = '5s';
begin;
-- Weekly fishing update: only members who ask for it, at most one email each week.
create table if not exists public.weekly_update_subscribers (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  coast text not null default 'both' check (coast in ('gulf', 'oman', 'both')),
  active boolean not null default true,
  token uuid not null unique default gen_random_uuid(),
  consented_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);
create table if not exists public.weekly_update_issues (
  week_start date primary key,
  content jsonb not null,
  built_at timestamptz not null default now()
);
create table if not exists public.weekly_update_deliveries (
  id uuid primary key default gen_random_uuid(),
  week_start date not null references public.weekly_update_issues(week_start),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'sending' check (status in ('sending', 'sent', 'skipped', 'failed')),
  attempts integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (week_start, user_id)
);
-- Official announcements already pointed out to support.
create table if not exists public.official_release_alerts (
  url text primary key, seen_at timestamptz not null default now()
);
alter table public.weekly_update_subscribers enable row level security;
alter table public.weekly_update_issues enable row level security;
alter table public.weekly_update_deliveries enable row level security;
alter table public.official_release_alerts enable row level security;
revoke all on public.weekly_update_subscribers, public.weekly_update_issues, public.weekly_update_deliveries, public.official_release_alerts from public, anon, authenticated;
grant select, insert, update, delete on public.weekly_update_subscribers, public.weekly_update_issues, public.weekly_update_deliveries, public.official_release_alerts to service_role;

-- Takes the next members due this week's email. A member whose send was interrupted is taken again
-- (the mail service drops a repeat of the same message), at most three times.
create or replace function public.claim_weekly_updates(p_week date, p_limit integer)
returns table (user_id uuid, email text, coast text, token uuid)
language sql volatile security definer set search_path = public, pg_temp as $$
  with due as (
    select s.user_id from public.weekly_update_subscribers s
      join auth.users u on u.id = s.user_id and u.email is not null and u.email_confirmed_at is not null
      left join public.weekly_update_deliveries d on d.week_start = p_week and d.user_id = s.user_id
     where s.active and (d.id is null or (d.status in ('sending', 'failed') and d.attempts < 3 and d.updated_at < now() - interval '10 minutes'))
     order by s.user_id limit least(greatest(p_limit, 0), 200)
  ), claimed as (
    insert into public.weekly_update_deliveries as d (week_start, user_id)
    select p_week, due.user_id from due
    on conflict (week_start, user_id) do update set status = 'sending', attempts = d.attempts + 1, updated_at = now()
      where d.status in ('sending', 'failed') and d.attempts < 3 and d.updated_at < now() - interval '10 minutes'
    returning d.user_id
  )
  select c.user_id, u.email::text, s.coast, s.token from claimed c
    join public.weekly_update_subscribers s on s.user_id = c.user_id
    join auth.users u on u.id = c.user_id
$$;
revoke all on function public.claim_weekly_updates(date, integer) from public, anon, authenticated;
grant execute on function public.claim_weekly_updates(date, integer) to service_role;
commit;
notify pgrst, 'reload schema';
