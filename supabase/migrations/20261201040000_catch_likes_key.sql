-- A primary key made of both foreign keys makes the API treat this table as a second link
-- between catches and profiles, which breaks every existing catches + profiles query.
set lock_timeout = '5s';
begin;
alter table public.catch_likes drop constraint catch_likes_pkey;
alter table public.catch_likes add column id uuid not null default gen_random_uuid() primary key;
alter table public.catch_likes add constraint catch_likes_once unique (catch_id, user_id);
commit;
notify pgrst, 'reload schema';
