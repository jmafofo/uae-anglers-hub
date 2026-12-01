set lock_timeout = '5s';
begin;
-- What the site owner did about each item in Admin > Issues. The newest handled or reopened entry decides where it shows.
create table if not exists public.admin_issue_log (
  id uuid primary key default gen_random_uuid(),
  issue_key text not null check (length(issue_key) between 3 and 120),
  action text not null check (action in ('handled', 'reopened', 'note', 'acted')),
  note text not null default '' check (length(note) <= 1000),
  admin_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists admin_issue_log_key_ix on public.admin_issue_log (issue_key, created_at desc);
create index if not exists admin_issue_log_time_ix on public.admin_issue_log (created_at desc);
alter table public.admin_issue_log enable row level security;
revoke all on public.admin_issue_log from public, anon, authenticated;
grant select, insert on public.admin_issue_log to service_role;
commit;
notify pgrst, 'reload schema';
