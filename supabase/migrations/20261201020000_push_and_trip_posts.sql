-- Phone push: the token table was never created in production, and app_config (which holds
-- the webhook secret) was readable by anyone. Club trips: the link to posts was missing.
set lock_timeout = '5s';
begin;
create extension if not exists pg_net;
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  expo_push_token text not null unique,
  platform text,
  created_at timestamptz default now()
);
create index if not exists push_tokens_user_ix on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
-- Registered through the API only.
revoke all on public.push_tokens from anon, authenticated;
grant select, insert, update, delete on public.push_tokens to service_role;

create table if not exists public.app_config (key text primary key, value text not null);
alter table public.app_config enable row level security;
do $$ declare p text; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'app_config' loop
    execute format('drop policy %I on public.app_config', p);
  end loop;
end $$;
revoke all on public.app_config from anon, authenticated;
grant select, insert, update, delete on public.app_config to service_role;

-- A push is best effort: it must never stop the notification itself from being saved.
create or replace function public.send_push_to_user(target_user_id uuid, p_title text, p_body text, p_data jsonb default '{}')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare webhook_url text; secret text;
begin
  if not exists (select 1 from public.push_tokens where user_id = target_user_id) then return; end if;
  select value into webhook_url from public.app_config where key = 'push_webhook_url';
  select value into secret from public.app_config where key = 'push_webhook_secret';
  if coalesce(webhook_url, '') = '' then return; end if;
  perform net.http_post(url := webhook_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-Push-Webhook-Secret', coalesce(secret, '')),
    body := jsonb_build_object('userId', target_user_id, 'title', p_title, 'body', p_body, 'data', p_data));
exception when others then
  raise warning 'push not sent: %', sqlerrm;
end; $$;
revoke all on function public.send_push_to_user(uuid, text, text, jsonb) from public, anon, authenticated;

create or replace function public.on_notification_created_send_push()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.send_push_to_user(new.user_id, new.title, left(new.body, 140),
    jsonb_build_object('type', new.type, 'link', new.link, 'threadId', new.thread_id, 'catchId', new.catch_id,
      'conversationId', new.conversation_id, 'notificationId', new.id));
  return new;
end; $$;
drop trigger if exists notification_created_push on public.notifications;
create trigger notification_created_push after insert on public.notifications
  for each row execute function public.on_notification_created_send_push();

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'trip_posts_post_id_fkey') then
    alter table public.trip_posts add constraint trip_posts_post_id_fkey foreign key (post_id) references public.posts(id) on delete cascade;
  end if;
end $$;
commit;
notify pgrst, 'reload schema';
