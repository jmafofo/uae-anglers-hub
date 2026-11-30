-- Records which member suggestions have been emailed to support, so none is missed.
-- Kept apart from suggestions because members can insert their own rows there.
set lock_timeout = '5s';
begin;
create table if not exists public.suggestion_deliveries (
  suggestion_id uuid primary key references public.suggestions(id) on delete cascade,
  sent_at timestamptz not null default now()
);
alter table public.suggestion_deliveries enable row level security;
revoke all on public.suggestion_deliveries from public, anon, authenticated;
grant select, insert, update, delete on public.suggestion_deliveries to service_role;
commit;
notify pgrst, 'reload schema';
