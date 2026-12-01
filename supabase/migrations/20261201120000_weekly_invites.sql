set lock_timeout = '5s';
begin;
-- One email to members who joined before the weekly update existed, asking whether they want it.
-- No answer means no further emails.
create table if not exists public.weekly_update_invites (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  attempts integer not null default 1,
  answer text check (answer in ('yes', 'no')),
  answered_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.weekly_update_invites enable row level security;
revoke all on public.weekly_update_invites from public, anon, authenticated;
grant select, insert, update, delete on public.weekly_update_invites to service_role;

create or replace function public.claim_weekly_invites(p_limit integer)
returns table (user_id uuid, email text, token uuid)
language sql volatile security definer set search_path = public, pg_temp as $$
  with due as (
    select p.id from public.profiles p
      join auth.users u on u.id = p.id and u.email is not null and u.email_confirmed_at is not null
        and u.created_at < '2026-12-02T00:00:00+04' and u.email !~* '@uaeangler\.com$'
        and (u.banned_until is null or u.banned_until < now())
      left join public.weekly_update_invites i on i.user_id = p.id
     where not exists (select 1 from public.weekly_update_subscribers s where s.user_id = p.id)
       and (i.user_id is null or (i.answer is null and i.status in ('sending', 'failed') and i.attempts < 3 and i.updated_at < now() - interval '10 minutes'))
     order by p.id limit least(greatest(p_limit, 0), 100)
  ), claimed as (
    insert into public.weekly_update_invites as i (user_id) select due.id from due
    on conflict (user_id) do update set status = 'sending', attempts = i.attempts + 1, updated_at = now()
      where i.answer is null and i.status in ('sending', 'failed') and i.attempts < 3 and i.updated_at < now() - interval '10 minutes'
    returning i.user_id, i.token
  )
  select c.user_id, u.email::text, c.token from claimed c join auth.users u on u.id = c.user_id
$$;

-- Records yes or no from the email. Returns false for an unknown link.
create or replace function public.answer_weekly_invite(p_token uuid, p_yes boolean)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare who uuid;
begin
  update public.weekly_update_invites set answer = case when p_yes then 'yes' else 'no' end, answered_at = now()
   where token = p_token returning user_id into who;
  if who is null then return false; end if;
  if p_yes then
    insert into public.weekly_update_subscribers as s (user_id) values (who)
    on conflict (user_id) do update set active = true, unsubscribed_at = null,
      consented_at = case when s.active then s.consented_at else now() end;
  else
    update public.weekly_update_subscribers set active = false, unsubscribed_at = now() where user_id = who and active;
  end if;
  return true;
end $$;
revoke all on function public.claim_weekly_invites(integer) from public, anon, authenticated;
revoke all on function public.answer_weekly_invite(uuid, boolean) from public, anon, authenticated;
grant execute on function public.claim_weekly_invites(integer) to service_role;
grant execute on function public.answer_weekly_invite(uuid, boolean) to service_role;
commit;
notify pgrst, 'reload schema';
