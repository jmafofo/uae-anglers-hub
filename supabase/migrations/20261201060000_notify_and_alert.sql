set lock_timeout = '5s';
begin;
-- The list had lost catch comments and club events, so commenting on another angler's catch or
-- inviting someone to a club failed. It also gains replies to suggestions.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'new_thread', 'new_reply', 'new_message', 'mention', 'catch_comment',
  'club_invite', 'club_join', 'trip_rsvp', 'event_reminder', 'crown_crowned', 'crown_dethroned',
  'suggestion_status'));

-- Which items waiting for review support has been told about.
create table if not exists public.admin_alerts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('report', 'spot', 'video')),
  ref_id uuid not null,
  sent_at timestamptz not null default now(),
  unique (kind, ref_id)
);
alter table public.admin_alerts enable row level security;
revoke all on public.admin_alerts from public, anon, authenticated;
grant select, insert, update, delete on public.admin_alerts to service_role;

create or replace function public.pending_admin_alerts()
returns table (kind text, ref_id uuid, title text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select q.kind, q.ref_id, q.title, q.created_at from (
    select 'report' as kind, r.id as ref_id, (r.target_type || ' reported as ' || replace(r.category, '_', ' ') || coalesce(': ' || r.reason, '')) as title, r.created_at
      from public.moderation_reports r where r.status = 'pending'
    union all
    select 'spot', s.id, s.name || coalesce(', ' || s.emirate, ''), s.created_at from public.spot_contributions s where s.status = 'pending'
    union all
    select 'video', v.id, coalesce(v.title, v.source_url), v.created_at from public.featured_videos v where v.status = 'pending'
  ) q
  where not exists (select 1 from public.admin_alerts a where a.kind = q.kind and a.ref_id = q.ref_id)
  order by q.created_at limit 50
$$;
revoke all on function public.pending_admin_alerts() from public, anon, authenticated;
grant execute on function public.pending_admin_alerts() to service_role;
commit;
notify pgrst, 'reload schema';
