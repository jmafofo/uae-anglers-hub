-- Run only against an empty disposable PostgreSQL database with psql -v ON_ERROR_STOP=1.
create role anon; create role authenticated; create role service_role bypassrls; create schema net; create schema auth; create function auth.uid() returns uuid language sql as 'select null::uuid';
create function net.http_post(url text, headers jsonb, body jsonb) returns bigint language plpgsql as $$ begin if url like '%boom%' then raise exception 'network down'; end if; insert into sent values (url, headers, body); return 1; end $$;
create table sent(url text, headers jsonb, body jsonb);
create table profiles(id uuid primary key, display_name text, username text);
create table catches(id uuid primary key default gen_random_uuid(), user_id uuid references profiles on delete cascade, species text, weight_kg numeric, photo_url text, photo_urls text[], is_public boolean default true, identification_status text, created_at timestamptz default now());
create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid, title text, body text, type text, link text, thread_id uuid, catch_id uuid, conversation_id uuid);
create table posts(id uuid primary key); create table trip_posts(id uuid primary key, post_id uuid);
create table app_config(key text primary key, value text not null); insert into app_config values ('push_webhook_url', 'https://x/push'), ('push_webhook_secret', 's3cret'); grant select on app_config to anon, authenticated;
insert into profiles select ('00000000-0000-0000-0000-00000000000' || g)::uuid, 'D' || g, 'u' || g from generate_series(1, 5) g;
create function uae_month(p_at timestamptz default now()) returns date language sql stable as $$ select date_trunc('month', p_at at time zone 'Asia/Dubai')::date $$;
create table listings(id uuid); alter table profiles add column is_admin boolean default false;
\ir ../supabase/migrations/20261201020000_push_and_trip_posts.sql
\ir ../supabase/migrations/20261201020000_push_and_trip_posts.sql
create or replace function public.guard_server_only_columns() returns trigger
language plpgsql security invoker set search_path = public, pg_temp as $$
declare col text; was jsonb; new_row jsonb := to_jsonb(new);
begin
  if current_user not in ('anon','authenticated') then return new; end if;
  if tg_op = 'UPDATE' then was := to_jsonb(old); end if;
  foreach col in array tg_argv loop
    if tg_op = 'UPDATE' and (new_row->col) is distinct from (was->col) then
      raise exception 'This field cannot be changed directly: %', col using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and coalesce(new_row->col, 'null'::jsonb) not in ('null','false') then
      raise exception 'This field cannot be set directly: %', col using errcode = '42501';
    end if;
  end loop;
  return new;
end; $$;
\ir ../supabase/migrations/20261201030000_catch_votes.sql
\ir ../supabase/migrations/20261201040000_catch_likes_key.sql
create function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.refused(q text, m text) returns void language plpgsql as $$ begin execute q; raise exception 'was allowed: %', q; exception when others then if sqlerrm not like m then raise; end if; end $$;
-- push
do $$ begin
 insert into notifications(user_id, title, body) values (pg_temp.u(1), 'hi', 'x'); assert (select count(*) = 0 from sent), 'no device, no push';
 insert into push_tokens(user_id, expo_push_token) values (pg_temp.u(1), 'ExponentPushToken[a]');
 insert into notifications(user_id, title, body) values (pg_temp.u(1), 'hi', 'x'); assert (select count(*) = 1 and max(headers->>'X-Push-Webhook-Secret') = 's3cret' from sent);
 update app_config set value = 'https://boom' where key = 'push_webhook_url'; insert into notifications(user_id, title) values (pg_temp.u(1), 'still saved'); assert (select count(*) = 3 from notifications), 'a failed push never blocks a notification';
 perform pg_temp.refused($q$insert into trip_posts values (gen_random_uuid(), gen_random_uuid())$q$, '%foreign key%');
end $$;
do $$ declare r text; begin foreach r in array array['anon', 'authenticated'] loop
 assert not has_table_privilege(r, 'app_config', 'select') and not has_table_privilege(r, 'push_tokens', 'select') and not has_function_privilege(r, 'send_push_to_user(uuid,text,text,jsonb)', 'execute') and not has_table_privilege(r, 'catch_likes', 'select') and not has_function_privilege(r, 'set_catch_like(uuid,uuid,boolean)', 'execute') and not has_function_privilege(r, 'catch_ranking(date)', 'execute'), r; end loop; end $$;
-- votes
set role service_role;
do $$ declare m date := uae_month(); a uuid; b uuid; old uuid; n uuid; begin
 reset role;
 insert into catches(user_id, species, photo_url) values (pg_temp.u(1), 'Hammour', 'p') returning id into a;
 insert into catches(user_id, species, photo_urls, photo_url) values (pg_temp.u(2), 'Kingfish', '{q}', 'z') returning id into b;
 insert into catches(user_id, species, photo_url, created_at) values (pg_temp.u(3), 'Queenfish', 'p', (m::timestamp at time zone 'Asia/Dubai') - interval '1 second') returning id into old;
 insert into catches(user_id, species) values (pg_temp.u(3), 'No photo') returning id into n;
 insert into catches(user_id, species, photo_url, is_public) values (pg_temp.u(3), 'Private', 'p', false);
 insert into catches(user_id, species, photo_url, identification_status) values (pg_temp.u(3), 'Unknown', 'p', 'unidentified');
 set role service_role;
 assert (select count(*) = 2 from catch_ranking(m)); assert (select photo = 'q' from catch_ranking(m) where species = 'Kingfish');
 assert (select species = 'Queenfish' and true from catch_ranking((m - interval '1 month')::date)), 'UAE midnight decides the month';
 assert set_catch_like(a, pg_temp.u(2), true) = 1 and set_catch_like(a, pg_temp.u(2), true) = 1 and set_catch_like(a, pg_temp.u(3), true) = 2 and set_catch_like(a, pg_temp.u(3), false) = 1;
 assert (select species = 'Hammour' and likes = 1 and angler = 'D1' from catch_ranking(m) limit 1);
 perform pg_temp.refused(format('select set_catch_like(%L,%L,true)', a, pg_temp.u(1)), 'You cannot like your own catch');
 perform pg_temp.refused(format('select set_catch_like(%L,%L,true)', old, pg_temp.u(1)), 'Voting for this catch is closed');
 perform pg_temp.refused(format('select set_catch_like(%L,%L,true)', n, pg_temp.u(1)), 'Voting for this catch is closed');
 reset role; grant select, update on catches to authenticated; set role authenticated;
 perform pg_temp.refused(format('update catches set created_at = now() where id = %L', old), 'This field cannot be changed directly%'); update catches set species = 'Renamed' where id = old; reset role;
end $$;
