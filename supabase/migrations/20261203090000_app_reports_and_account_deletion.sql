-- Ocean Sentinel needs (Apple 1.2 and 5.1.1(v)):
--  1. members can report feed posts and their comments, like forum posts;
--  2. members can delete their account from inside the app.
set lock_timeout = '5s';
begin;

alter table public.posts add column if not exists deleted_by uuid references public.profiles(id) on delete set null;
alter table public.posts add column if not exists deleted_reason text;
alter table public.post_comments add column if not exists deleted_by uuid references public.profiles(id) on delete set null;
alter table public.post_comments add column if not exists deleted_reason text;

alter table public.moderation_reports drop constraint if exists moderation_reports_target_type_check;
alter table public.moderation_reports add constraint moderation_reports_target_type_check
  check (target_type in ('thread', 'reply', 'catch_comment', 'post', 'post_comment'));

-- Same rule as before (three different members hide it until an admin decides), now for every reported kind.
create or replace function public.forum_auto_hide_on_reports()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  distinct_reporters int;
  threshold constant int := 3;
  tbl text := case new.target_type
    when 'thread' then 'forum_threads' when 'reply' then 'forum_replies' when 'catch_comment' then 'catch_comments'
    when 'post' then 'posts' when 'post_comment' then 'post_comments' end;
  already boolean;
begin
  if tbl is null then return new; end if;
  execute format('select exists(select 1 from public.%I where id = $1 and deleted_at is not null)', tbl) into already using new.target_id;
  if already then return new; end if;
  select count(distinct reporter_id) into distinct_reporters from public.moderation_reports
    where target_type = new.target_type and target_id = new.target_id and status = 'pending';
  if distinct_reporters >= threshold then
    execute format('update public.%I set deleted_at = now(), deleted_reason = $2 where id = $1 and deleted_at is null', tbl)
      using new.target_id, 'Auto-hidden after ' || threshold || ' reports — pending admin review';
  end if;
  return new;
end; $$;
revoke execute on function public.forum_auto_hide_on_reports() from public, anon, authenticated;

-- Accounts that could not be removed at once (for example because of payment records the law requires us to keep).
create table if not exists public.account_deletion_requests (
  user_id uuid primary key,
  email text,
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'done')),
  last_error text,
  done_at timestamptz
);
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from anon, authenticated;

commit;
notify pgrst, 'reload schema';
