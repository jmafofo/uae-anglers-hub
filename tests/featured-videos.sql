-- Run only against an empty disposable PostgreSQL database with psql -v ON_ERROR_STOP=1.
create role anon; create role authenticated; create role service_role bypassrls;
create table profiles(id uuid primary key);
insert into profiles select ('00000000-0000-0000-0000-00000000000' || g)::uuid from generate_series(1, 5) g;
\ir ../supabase/migrations/20261130230000_featured_videos.sql
create function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.v(k text) returns uuid language sql as $$ select id from featured_videos where video_id = k $$;
create function pg_temp.refused(q text, like_msg text) returns void language plpgsql as $$ begin execute q; raise exception 'was allowed: %', q; exception when others then if sqlerrm not like like_msg then raise; end if; end $$;
set role service_role;
insert into featured_videos(user_id, kind, source_url, video_id, title, creator) values (pg_temp.u(1), 'video', 'https://www.youtube.com/watch?v=aaaaaaaaaaa', 'aaaaaaaaaaa', 'Mine', 'Me');
do $$ declare m date := uae_month(); a uuid := pg_temp.v('W4-Vie4zJ9g'); b uuid := pg_temp.v('cvph20t40zc'); p uuid := pg_temp.v('aaaaaaaaaaa'); begin
 assert (select count(*) = 4 from video_ranking(m)), 'pending videos are not shown';
 perform pg_temp.refused(format('select set_video_like(%L,%L,true)', p, pg_temp.u(2)), 'Video not found');
 update featured_videos set status = 'approved', reviewed_at = now() where id = p;
 perform pg_temp.refused(format('select set_video_like(%L,%L,true)', p, pg_temp.u(1)), 'You cannot like your own video');
 assert set_video_like(b, pg_temp.u(1), true) = 1 and set_video_like(b, pg_temp.u(1), true) = 1, 'one like each';
 assert set_video_like(b, pg_temp.u(2), true) = 2; assert set_video_like(b, pg_temp.u(2), false) = 1; assert set_video_like(b, pg_temp.u(2), true) = 2;
 assert set_video_like(a, pg_temp.u(3), true) = 1;
 assert (select video_id = 'cvph20t40zc' and likes = 2 from video_ranking(m) limit 1), 'most likes first';
 -- last month is closed: unliking now does not change it, and it has its own order
 insert into video_likes(video, user_id, month, created_at) select a, pg_temp.u(g), (m - interval '1 month')::date, now() - interval '30 days' from generate_series(1, 3) g;
 perform set_video_like(a, pg_temp.u(3), false);
 assert (select video_id = 'W4-Vie4zJ9g' and likes = 3 from video_ranking((m - interval '1 month')::date) limit 1);
 assert (select likes = 0 from video_ranking(m) where video_id = 'W4-Vie4zJ9g');
 -- tie: whichever reached the total first
 delete from video_likes where month = m;
 insert into video_likes(video, user_id, month, created_at) values (a, pg_temp.u(1), m, now()), (b, pg_temp.u(1), m, now() - interval '1 hour');
 assert (select video_id = 'cvph20t40zc' from video_ranking(m) limit 1), 'tie goes to the first to reach it';
 update featured_videos set status = 'rejected' where id = b; assert (select count(*) = 4 from video_ranking(m)) and not exists (select 1 from video_ranking(m) where video_id = 'cvph20t40zc');
 perform pg_temp.refused(format('select set_video_like(%L,%L,true)', b, pg_temp.u(4)), 'Video not found');
 insert into featured_videos(user_id, kind, source_url, video_id) values (pg_temp.u(2), 'video', 'https://www.youtube.com/watch?v=cvph20t40zc', 'cvph20t40zc');
 perform pg_temp.refused($q$insert into featured_videos(kind, source_url, video_id) values ('video', 'https://www.youtube.com/watch?v=aaaaaaaaaaa', 'aaaaaaaaaaa')$q$, 'duplicate key%');
 perform pg_temp.refused($q$insert into featured_videos(kind, source_url, video_id) values ('video', 'https://evil.com/', 'bbbbbbbbbbb')$q$, '%violates check%');
 perform pg_temp.refused($q$insert into featured_videos(kind, source_url) values ('video', 'https://www.youtube.com/x')$q$, '%violates check%');
 perform pg_temp.refused($q$insert into featured_videos(kind, source_url, status) values ('channel', 'https://www.youtube.com/@x', 'approved')$q$, '%violates check%');
end $$;
reset role;
do $$ declare r text; begin foreach r in array array['anon', 'authenticated'] loop
 assert not has_table_privilege(r, 'featured_videos', 'select') and not has_table_privilege(r, 'video_likes', 'insert') and not has_function_privilege(r, 'set_video_like(uuid,uuid,boolean)', 'execute') and not has_function_privilege(r, 'video_ranking(date)', 'execute'), r;
end loop; end $$;
do $$ begin assert uae_month('2026-11-30 19:59:59+00') = '2026-11-01' and uae_month('2026-11-30 20:00:00+00') = '2026-12-01'; end $$;
delete from profiles; -- deleting a member removes their videos and likes, not the curated films
do $$ begin assert (select count(*) from video_likes) = 0 and (select count(*) from featured_videos) = 4; end $$;
