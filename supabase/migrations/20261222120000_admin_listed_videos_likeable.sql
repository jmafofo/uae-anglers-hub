-- Admins often list other anglers' channels themselves. Their own submission
-- shouldn't stop them liking it; the "own video" rule still applies to members.
create or replace function public.set_video_like(p_video uuid, p_user uuid, p_liked boolean) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.featured_videos; m date := public.uae_month();
begin
  select * into v from public.featured_videos where id = p_video and status = 'approved' for share;
  if not found then raise exception 'Video not found'; end if;
  if v.user_id = p_user and not coalesce((select is_admin from public.profiles where id = p_user), false) then
    raise exception 'You cannot like your own video';
  end if;
  if p_liked then
    insert into public.video_likes(video, user_id, month) values (p_video, p_user, m) on conflict do nothing;
  else
    delete from public.video_likes where video = p_video and user_id = p_user and month = m;
  end if;
  return (select count(*) from public.video_likes where video = p_video and month = m);
end; $$;

revoke execute on function public.set_video_like(uuid, uuid, boolean) from public, anon, authenticated;
