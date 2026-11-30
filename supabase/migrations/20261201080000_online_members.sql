set lock_timeout = '5s';
begin;
-- ── Who is online ──────────────────────────────────────────
-- Written only by the server, so nobody can appear as someone else. One row per member: no history.
create table if not exists public.member_activity (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
create index if not exists member_activity_seen on public.member_activity(last_seen_at desc);
alter table public.member_activity enable row level security;
revoke all on public.member_activity from public, anon, authenticated;
grant select, insert, update, delete on public.member_activity to service_role;

create or replace function public.touch_activity(p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.member_activity (user_id, last_seen_at)
  select id, now() from public.profiles where id = p_user and not coalesce(appear_offline, false)
  on conflict (user_id) do update set last_seen_at = now() where member_activity.last_seen_at < now() - interval '20 seconds'
$$;

-- Appearing offline removes the record at once, wherever the setting is changed from.
create or replace function public.forget_activity() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.member_activity where user_id = new.id;
  return new;
end; $$;
drop trigger if exists profiles_forget_activity on public.profiles;
create trigger profiles_forget_activity after update of appear_offline on public.profiles
  for each row when (new.appear_offline) execute function public.forget_activity();

-- ── Who may message whom ───────────────────────────────────
create or replace function public.can_message(p_from uuid, p_to uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_from <> p_to
    and not exists (select 1 from public.blocked_users where (blocker_id = p_to and blocked_id = p_from) or (blocker_id = p_from and blocked_id = p_to))
    and exists (select 1 from public.profiles p where p.id = p_to and (coalesce(p.dm_policy, 'open') = 'open'
      or (p.dm_policy = 'followers_only' and exists (select 1 from public.follows where follower_id = p_to and following_id = p_from))))
$$;

create or replace function public.refuses_messages(p_from uuid, p_ids uuid[]) returns setof uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select i from unnest(p_ids) i where i <> p_from and not public.can_message(p_from, i)
$$;

create or replace function public.online_members(p_me uuid)
returns table (id uuid, username text, display_name text, avatar_url text, emirate text, last_seen_at timestamptz, can_message boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.emirate, a.last_seen_at, public.can_message(p_me, p.id)
  from public.member_activity a join public.profiles p on p.id = a.user_id
  where p.id <> p_me and not coalesce(p.appear_offline, false) and a.last_seen_at > now() - interval '7 days'
    and not exists (select 1 from public.blocked_users b where (b.blocker_id = p.id and b.blocked_id = p_me) or (b.blocker_id = p_me and b.blocked_id = p.id))
  order by a.last_seen_at desc limit 100
$$;
revoke all on function public.touch_activity(uuid), public.forget_activity(), public.can_message(uuid, uuid), public.refuses_messages(uuid, uuid[]), public.online_members(uuid) from public, anon, authenticated;
grant execute on function public.touch_activity(uuid), public.can_message(uuid, uuid), public.refuses_messages(uuid, uuid[]), public.online_members(uuid) to service_role;

create or replace function public.get_or_create_dm(p_other_user_id uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); conv_id uuid;
begin
  if me is null then raise exception 'auth required'; end if;
  if me = p_other_user_id then raise exception 'cannot DM yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_other_user_id) then raise exception 'recipient not found'; end if;
  if not public.can_message(me, p_other_user_id) then raise exception 'recipient does not accept messages from you'; end if;
  -- Two people pressing Chat at once still share one conversation.
  perform pg_advisory_xact_lock(hashtextextended(least(me, p_other_user_id)::text || greatest(me, p_other_user_id)::text, 0));
  select c.id into conv_id from public.conversations c
  where c.type = 'dm'
    and exists (select 1 from public.conversation_members where conversation_id = c.id and user_id = me)
    and exists (select 1 from public.conversation_members where conversation_id = c.id and user_id = p_other_user_id)
  order by c.created_at limit 1;
  if found then return conv_id; end if;
  insert into public.conversations (type, created_by) values ('dm', me) returning id into conv_id;
  insert into public.conversation_members (conversation_id, user_id) values (conv_id, me), (conv_id, p_other_user_id);
  return conv_id;
end; $$;
revoke all on function public.get_or_create_dm(uuid) from public, anon;
grant execute on function public.get_or_create_dm(uuid) to authenticated;

-- A block also ends an existing one-to-one chat, from either side.
create or replace function public.messages_respect_blocks() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.conversations where id = new.conversation_id and type = 'dm')
    and exists (select 1 from public.conversation_members m join public.blocked_users b
      on (b.blocker_id = m.user_id and b.blocked_id = new.sender_id) or (b.blocker_id = new.sender_id and b.blocked_id = m.user_id)
      where m.conversation_id = new.conversation_id and m.user_id <> new.sender_id) then
    raise exception 'You can no longer message this member' using errcode = 'P0001';
  end if;
  return new;
end; $$;
revoke all on function public.messages_respect_blocks() from public, anon, authenticated;
drop trigger if exists messages_respect_blocks on public.messages;
create trigger messages_respect_blocks before insert on public.messages for each row execute function public.messages_respect_blocks();

-- ── Private chats stay private ─────────────────────────────
-- Anyone could add themselves to a conversation they knew the id of, or change their own role.
create or replace function public.owns_conversation(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations where id = p_conv and created_by = auth.uid() and type = 'group')
$$;
revoke all on function public.owns_conversation(uuid) from public;
grant execute on function public.owns_conversation(uuid) to anon, authenticated, service_role;
drop policy if exists "Self-join own conv or admin invite" on public.conversation_members;
create policy "Self-join own conv or admin invite" on public.conversation_members for insert
  with check ((auth.uid() = user_id and public.owns_conversation(conversation_id)) or public.is_conversation_admin(conversation_id, auth.uid()));
revoke update on public.conversation_members from anon, authenticated;
grant update (last_read_at) on public.conversation_members to authenticated;
commit;
notify pgrst, 'reload schema';
