-- Chat that anglers can plan with: replies, photos, shared spots and
-- locations, trip plans with Going / Maybe / Can't, polls, reactions,
-- mute, invite links and public groups.

-- ── Messages ─────────────────────────────────────────────────
alter table public.messages add column if not exists kind text not null default 'text';
do $$ begin
  alter table public.messages add constraint messages_kind_check
    check (kind in ('text', 'photo', 'spot', 'location', 'plan', 'poll'));
exception when duplicate_object then null; end $$;
alter table public.messages add column if not exists reply_to uuid references public.messages(id) on delete set null;
-- Card details: photo path, spot, location, plan or poll. The body always
-- holds a readable line too, so older apps and the website show something.
alter table public.messages add column if not exists attachment jsonb;
do $$ begin
  alter table public.messages add constraint messages_attachment_object
    check (attachment is null or jsonb_typeof(attachment) = 'object');
exception when duplicate_object then null; end $$;

-- ── Reactions: one emoji per member per message ──────────────
create table if not exists public.message_reactions (
  message_id  uuid not null references public.messages(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- ── Answers to plans (going / maybe / no) and polls (option number) ──
create table if not exists public.message_responses (
  message_id  uuid not null references public.messages(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  choice      text not null check (char_length(choice) between 1 and 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.message_reactions enable row level security;
alter table public.message_responses enable row level security;
drop policy if exists "Members see reactions" on public.message_reactions;
create policy "Members see reactions" on public.message_reactions for select using (
  exists (select 1 from public.messages m join public.conversation_members cm on cm.conversation_id = m.conversation_id
          where m.id = message_reactions.message_id and cm.user_id = auth.uid()));
drop policy if exists "Members see responses" on public.message_responses;
create policy "Members see responses" on public.message_responses for select using (
  exists (select 1 from public.messages m join public.conversation_members cm on cm.conversation_id = m.conversation_id
          where m.id = message_responses.message_id and cm.user_id = auth.uid()));
-- Writes go through the website API (service role), which checks membership.

-- ── Members: mute ────────────────────────────────────────────
alter table public.conversation_members add column if not exists muted_until timestamptz;

-- ── Groups: description, invite link, public groups ──────────
alter table public.conversations add column if not exists description text;
alter table public.conversations add column if not exists invite_code text;
alter table public.conversations add column if not exists is_public boolean not null default false;
alter table public.conversations add column if not exists emirate text;
create unique index if not exists conversations_invite_code_ux on public.conversations (invite_code) where invite_code is not null;
create index if not exists conversations_public_ix on public.conversations (is_public, last_message_at desc) where is_public;

-- ── Notifications: skip muted members; name the group ────────
create or replace function public.notify_on_new_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  sender_name text;
  conv record;
begin
  select coalesce(display_name, username, 'Someone') into sender_name from public.profiles where id = new.sender_id;
  select type, name into conv from public.conversations where id = new.conversation_id;
  insert into public.notifications (user_id, type, title, body, link, conversation_id)
  select
    cm.user_id,
    'new_message',
    case when conv.type = 'group' then coalesce(sender_name, 'Someone') || ' in ' || coalesce(conv.name, 'a group')
         else coalesce(sender_name, 'Someone') || ' sent you a message' end,
    left(new.body, 120),
    '/community/messages?c=' || new.conversation_id,
    new.conversation_id
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id
    and cm.user_id != new.sender_id
    and (cm.muted_until is null or cm.muted_until < now());
  return new;
end;
$$;

-- ── Private storage for chat photos (shown with short-lived signed links) ──
insert into storage.buckets (id, name, public)
values ('chat-media', 'chat-media', false)
on conflict (id) do update set public = false;

-- ── Live updates for reactions and answers ───────────────────
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions') then
    alter publication supabase_realtime add table public.message_reactions;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_responses') then
    alter publication supabase_realtime add table public.message_responses;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ── Cards only through the website API, which checks them ────
-- Signed-in clients writing straight to the table (the lounges do) may send
-- plain text only, and may not turn a message into a card afterwards.
create or replace function public.messages_cards_via_api() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return new; end if;  -- service role (website API)
  if tg_op = 'INSERT' and (new.kind <> 'text' or new.attachment is not null or new.reply_to is not null) then
    raise exception 'Send cards through the app' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and (new.kind is distinct from old.kind or new.attachment is distinct from old.attachment or new.reply_to is distinct from old.reply_to) then
    raise exception 'Cards cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end; $$;
revoke all on function public.messages_cards_via_api() from public, anon, authenticated;
drop trigger if exists messages_cards_via_api on public.messages;
create trigger messages_cards_via_api before insert or update on public.messages
  for each row execute function public.messages_cards_via_api();

-- ── Who joins a group ────────────────────────────────────────
-- Adding people goes through the website API, which allows only connections
-- (or an invite link / public group the person chose to join). Clients may
-- only add themselves to a group they just created.
drop policy if exists "Self-join own conv or admin invite" on public.conversation_members;
drop policy if exists "Self-join own new group" on public.conversation_members;
create policy "Self-join own new group" on public.conversation_members for insert
  with check (auth.uid() = user_id and public.owns_conversation(conversation_id));

-- Group admins may still rename a group from the website; the public,
-- invite and emirate settings change only through the API.
revoke update on public.conversations from anon, authenticated;
grant update (name, description) on public.conversations to authenticated;

notify pgrst, 'reload schema';
