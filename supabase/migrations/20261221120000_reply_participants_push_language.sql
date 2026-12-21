-- 1. A new forum reply now also tells everyone who has already replied in the
--    thread (member suggestion: "a new message/reply notification instead of
--    having to check regularly"). Before, only the thread's author was told.
--    Their title is 'New reply in "<thread>"'; lib/notification-text.ts
--    translates it, so keep the two in step.
-- 2. push_tokens.language: the app's language on that phone, so phone alerts
--    are sent in the reader's language (see app/api/push/deliver).

create or replace function public.notify_on_new_reply()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  thread_record public.forum_threads%rowtype;
  reply_excerpt text;
  mention_name  text;
  mention_id    uuid;
  mentioned     uuid[] := '{}';
  link_path     text;
begin
  select * into thread_record from public.forum_threads where id = new.thread_id;
  if not found then return new; end if;

  reply_excerpt := left(new.body, 140);
  link_path := '/forum/thread/' || thread_record.id::text;

  -- (a) The thread's author (not for their own replies).
  if thread_record.user_id is distinct from new.user_id then
    insert into public.notifications (user_id, type, title, body, link, thread_id)
    values (thread_record.user_id, 'new_reply',
      'New reply on "' || left(thread_record.title, 60) || '"',
      reply_excerpt, link_path, thread_record.id);
  end if;

  -- (b) People @mentioned in the reply (not the replier or the author).
  for mention_name in
    select distinct lower((regexp_matches(new.body, '@([A-Za-z0-9_-]{3,30})', 'g'))[1])
  loop
    select id into mention_id
    from public.profiles
    where username = mention_name
      and id is distinct from new.user_id
      and id is distinct from thread_record.user_id;
    if found then
      mentioned := mentioned || mention_id;
      insert into public.notifications (user_id, type, title, body, link, thread_id)
      values (mention_id, 'mention', 'You were mentioned in a reply',
        reply_excerpt, link_path, thread_record.id);
    end if;
  end loop;

  -- (c) Everyone else who has replied in the thread, once each.
  insert into public.notifications (user_id, type, title, body, link, thread_id)
  select distinct r.user_id, 'new_reply',
    'New reply in "' || left(thread_record.title, 60) || '"',
    reply_excerpt, link_path, thread_record.id
  from public.forum_replies r
  where r.thread_id = new.thread_id
    and r.id <> new.id
    and r.deleted_at is null
    and r.user_id is not null
    and r.user_id is distinct from new.user_id
    and r.user_id is distinct from thread_record.user_id
    and not (r.user_id = any(mentioned));

  return new;
end;
$function$;

revoke execute on function public.notify_on_new_reply() from public, authenticated, anon;

alter table public.push_tokens add column if not exists language text;
