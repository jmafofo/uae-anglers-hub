-- Catch of the month: members like public catches with a photo, during the month they were posted.
set lock_timeout = '5s';
begin;
create table public.catch_likes (
  catch_id uuid not null references public.catches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (catch_id, user_id)
);
create index catch_likes_user on public.catch_likes(user_id);
create index if not exists catches_created_public on public.catches(created_at) where is_public;
alter table public.catch_likes enable row level security;
revoke all on public.catch_likes from anon, authenticated;
grant select, insert, update, delete on public.catch_likes to service_role;

-- A catch cannot be moved into another month or to another angler after posting.
drop trigger if exists aa_guard_catch on public.catches;
create trigger aa_guard_catch before update on public.catches for each row execute function public.guard_server_only_columns('created_at', 'user_id');

create function public.catch_in_contest(c public.catches, p_month date) returns boolean language sql stable set search_path = public, pg_temp as $$
  select c.is_public is true and coalesce(c.identification_status, 'identified') = 'identified'
    and (coalesce(c.photo_url, '') <> '' or coalesce(array_length(c.photo_urls, 1), 0) > 0)
    and c.created_at >= (p_month::timestamp at time zone 'Asia/Dubai')
    and c.created_at < ((p_month + interval '1 month')::timestamp at time zone 'Asia/Dubai')
$$;
create function public.set_catch_like(p_catch uuid, p_user uuid, p_liked boolean) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.catches;
begin
  select * into c from public.catches where id = p_catch for share;
  if not found or c.is_public is not true then raise exception 'Catch not found'; end if;
  if not public.catch_in_contest(c, public.uae_month()) then raise exception 'Voting for this catch is closed'; end if;
  if c.user_id = p_user then raise exception 'You cannot like your own catch'; end if;
  if p_liked then insert into public.catch_likes(catch_id, user_id) values (p_catch, p_user) on conflict do nothing;
  else delete from public.catch_likes where catch_id = p_catch and user_id = p_user; end if;
  return (select count(*) from public.catch_likes where catch_id = p_catch);
end; $$;
-- No coordinates or location: the ranking never reveals a fishing spot.
create function public.catch_ranking(p_month date) returns table (id uuid, species text, weight_kg numeric, photo text, angler text, username text, likes bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.id, c.species, c.weight_kg, coalesce(c.photo_urls[1], c.photo_url), coalesce(p.display_name, p.username), p.username, count(l.user_id)
  from public.catches c join public.profiles p on p.id = c.user_id left join public.catch_likes l on l.catch_id = c.id
  where public.catch_in_contest(c, p_month)
  group by c.id, p.id
  order by count(l.user_id) desc, max(l.created_at) asc nulls last, c.created_at desc, c.id
  limit 100
$$;
do $$ declare f text; begin
  foreach f in array array['catch_in_contest(public.catches,date)', 'set_catch_like(uuid,uuid,boolean)', 'catch_ranking(date)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';
