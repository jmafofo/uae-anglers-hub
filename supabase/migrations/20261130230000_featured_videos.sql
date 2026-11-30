-- Viewer-voted fishing videos. Server only: pages read through the API, never the tables.
set lock_timeout = '5s';
begin;
create table public.featured_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade, -- null: chosen by UAEAngler
  kind text not null check (kind in ('video', 'channel')),
  source_url text not null check (source_url ~ '^https://www\.youtube\.com/' and char_length(source_url) <= 200),
  video_id text check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text check (char_length(title) between 1 and 200),
  creator text check (char_length(creator) between 1 and 120),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text check (char_length(review_note) <= 500),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'approved' or (video_id is not null and title is not null and creator is not null)),
  check (kind = 'channel' or video_id is not null)
);
create unique index featured_videos_once on public.featured_videos(video_id) where status <> 'rejected';
create unique index featured_channels_once on public.featured_videos(source_url) where kind = 'channel' and status = 'pending';
create index featured_videos_user on public.featured_videos(user_id, created_at desc);

-- One like per person, per video, per month (UAE time). Past months cannot change.
create table public.video_likes (
  video uuid not null references public.featured_videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  month date not null,
  created_at timestamptz not null default now(),
  primary key (video, month, user_id)
);
create index video_likes_user on public.video_likes(user_id, month);
alter table public.featured_videos enable row level security;
alter table public.video_likes enable row level security;
revoke all on public.featured_videos, public.video_likes from anon, authenticated;
grant select, insert, update, delete on public.featured_videos, public.video_likes to service_role;

create function public.uae_month(p_at timestamptz default now()) returns date language sql stable set search_path = public, pg_temp
  as $$ select date_trunc('month', p_at at time zone 'Asia/Dubai')::date $$;

create function public.set_video_like(p_video uuid, p_user uuid, p_liked boolean) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.featured_videos; m date := public.uae_month();
begin
  select * into v from public.featured_videos where id = p_video and status = 'approved' for share;
  if not found then raise exception 'Video not found'; end if;
  if v.user_id = p_user then raise exception 'You cannot like your own video'; end if;
  if p_liked then
    insert into public.video_likes(video, user_id, month) values (p_video, p_user, m) on conflict do nothing;
  else
    delete from public.video_likes where video = p_video and user_id = p_user and month = m;
  end if;
  return (select count(*) from public.video_likes where video = p_video and month = m);
end; $$;

-- Most likes first; a tie goes to the video that reached its total first.
create function public.video_ranking(p_month date) returns table (id uuid, video_id text, title text, creator text, likes bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select v.id, v.video_id, v.title, v.creator, count(l.user_id)
  from public.featured_videos v left join public.video_likes l on l.video = v.id and l.month = p_month
  where v.status = 'approved'
  group by v.id
  order by count(l.user_id) desc, max(l.created_at) asc nulls last, v.reviewed_at desc nulls last, v.id
  limit 100
$$;
do $$ declare f text; begin
  foreach f in array array['uae_month(timestamptz)', 'set_video_like(uuid,uuid,boolean)', 'video_ranking(date)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- The films already on the home page, so viewers can vote for them too.
insert into public.featured_videos(kind, source_url, video_id, title, creator, status, reviewed_at) values
  ('video', 'https://www.youtube.com/watch?v=W4-Vie4zJ9g', 'W4-Vie4zJ9g', 'GT fishing in Abu Dhabi', 'Mallu Anglers AUH', 'approved', now()),
  ('video', 'https://www.youtube.com/watch?v=cvph20t40zc', 'cvph20t40zc', 'A day offshore in Fujairah', 'Almheiri', 'approved', now() - interval '1 minute'),
  ('video', 'https://www.youtube.com/watch?v=DxmekXHELUI', 'DxmekXHELUI', 'Exploring Abu Dhabi’s fishing spots', 'The Angler’s Tales', 'approved', now() - interval '2 minutes'),
  ('video', 'https://www.youtube.com/watch?v=q0hxf5yMiA0', 'q0hxf5yMiA0', 'Kingfish fishing at Ajman Corniche', 'Ashfaq Fishing', 'approved', now() - interval '3 minutes');
commit;
notify pgrst, 'reload schema';
