-- Connect before you chat: a member can message someone (or add them to a
-- group) only after that person has accepted a connection request. Keeps
-- members' privacy and stops spam. Anglers who already have a one-to-one
-- chat are treated as connected, so nothing they have is cut off.

create table if not exists public.chat_connections (
  id            uuid primary key default gen_random_uuid(),
  requester_id  uuid not null references public.profiles(id) on delete cascade,
  addressee_id  uuid not null references public.profiles(id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  note          text check (note is null or char_length(note) <= 200),
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  check (requester_id <> addressee_id)
);
-- One row per pair, whichever way round.
create unique index if not exists chat_connections_pair_ux
  on public.chat_connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists chat_connections_addressee_ix on public.chat_connections (addressee_id, status);
create index if not exists chat_connections_requester_ix on public.chat_connections (requester_id, status);

alter table public.chat_connections enable row level security;
drop policy if exists "See own connections" on public.chat_connections;
create policy "See own connections" on public.chat_connections for select
  using (auth.uid() = requester_id or auth.uid() = addressee_id);
-- Requests and answers go through the website API (service role), which applies the rules.

create or replace function public.are_connected(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.chat_connections
    where status = 'accepted' and least(requester_id, addressee_id) = least(p_a, p_b) and greatest(requester_id, addressee_id) = greatest(p_a, p_b))
$$;

-- Who may message whom: not blocked either way, connected, and the other
-- member has not closed their messages.
create or replace function public.can_message(p_from uuid, p_to uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_from <> p_to
    and not exists (select 1 from public.blocked_users where (blocker_id = p_to and blocked_id = p_from) or (blocker_id = p_from and blocked_id = p_to))
    and exists (select 1 from public.profiles p where p.id = p_to and coalesce(p.dm_policy, 'open') <> 'closed')
    and public.are_connected(p_from, p_to)
$$;

-- Who may send a connection request: not blocked either way, and the other
-- member accepts requests (dm_policy open, or followers_only and they follow the sender).
create or replace function public.can_request_connection(p_from uuid, p_to uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_from <> p_to
    and not exists (select 1 from public.blocked_users where (blocker_id = p_to and blocked_id = p_from) or (blocker_id = p_from and blocked_id = p_to))
    and exists (select 1 from public.profiles p where p.id = p_to and (coalesce(p.dm_policy, 'open') = 'open'
      or (p.dm_policy = 'followers_only' and exists (select 1 from public.follows where follower_id = p_to and following_id = p_from))))
$$;

revoke all on function public.are_connected(uuid, uuid), public.can_request_connection(uuid, uuid) from public, anon, authenticated;
grant execute on function public.are_connected(uuid, uuid), public.can_request_connection(uuid, uuid) to service_role;
-- can_message keeps its earlier grants (service role only).

-- Anglers already chatting one-to-one stay able to.
insert into public.chat_connections (requester_id, addressee_id, status, created_at, responded_at)
select distinct on (least(a.user_id, b.user_id), greatest(a.user_id, b.user_id))
  least(a.user_id, b.user_id), greatest(a.user_id, b.user_id), 'accepted', c.created_at, c.created_at
from public.conversations c
join public.conversation_members a on a.conversation_id = c.id
join public.conversation_members b on b.conversation_id = c.id and b.user_id > a.user_id
where c.type = 'dm'
on conflict do nothing;

-- ── Notifications for requests and acceptances ───────────────
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'new_thread', 'new_reply', 'new_message', 'mention', 'catch_comment',
  'club_invite', 'club_join', 'trip_rsvp', 'event_reminder', 'crown_crowned', 'crown_dethroned',
  'suggestion_status', 'charter_booking', 'connection_request', 'connection_accepted')) not valid;
-- not valid: checks new rows only, so an older row of another type cannot stop this migration.

create or replace function public.notify_on_connection() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare who text;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    select coalesce(display_name, username, 'An angler') into who from public.profiles where id = new.requester_id;
    insert into public.notifications (user_id, type, title, body, link)
    values (new.addressee_id, 'connection_request', who || ' wants to connect', coalesce(left(new.note, 120), 'Accept to chat with each other.'), '/community/messages?requests=1');
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status = 'pending' then
    select coalesce(display_name, username, 'An angler') into who from public.profiles where id = new.addressee_id;
    insert into public.notifications (user_id, type, title, body, link)
    values (new.requester_id, 'connection_accepted', who || ' accepted your request', 'You can now chat with each other.', '/community/messages');
  end if;
  return new;
end; $$;
revoke all on function public.notify_on_connection() from public, anon, authenticated;
drop trigger if exists chat_connections_notify on public.chat_connections;
create trigger chat_connections_notify after insert or update of status on public.chat_connections
  for each row execute function public.notify_on_connection();

-- A one-to-one chat stops when either member blocks or removes the connection.
create or replace function public.messages_respect_blocks() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.conversations where id = new.conversation_id and type = 'dm')
    and exists (select 1 from public.conversation_members m
      where m.conversation_id = new.conversation_id and m.user_id <> new.sender_id
        and not public.can_message(new.sender_id, m.user_id)) then
    raise exception 'You can no longer message this member' using errcode = 'P0001';
  end if;
  return new;
end; $$;
revoke all on function public.messages_respect_blocks() from public, anon, authenticated;
