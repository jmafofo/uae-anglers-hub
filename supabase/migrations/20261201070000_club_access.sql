-- Club rules queried club_members from inside its own policy, so every member read of clubs, members,
-- trips and RSVPs failed. Inside those subqueries "club_members.club_id" also meant the inner table,
-- so a member of one club would have counted as a member of all.
set lock_timeout = '5s';
begin;
create or replace function public.my_club_role(p_club uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.club_members where club_id = p_club and user_id = auth.uid() and status = 'active' limit 1
$$;
revoke all on function public.my_club_role(uuid) from public;
grant execute on function public.my_club_role(uuid) to anon, authenticated, service_role;

drop policy if exists "Clubs viewable by members or if public" on public.clubs;
create policy "Clubs viewable by members or if public" on public.clubs for select
  using (visibility = 'public' or created_by = auth.uid() or public.my_club_role(id) is not null);

drop policy if exists "Club members viewable by club members" on public.club_members;
create policy "Club members viewable by club members" on public.club_members for select
  using (user_id = auth.uid() or public.my_club_role(club_id) is not null);

drop policy if exists "Club owners and admins can invite members" on public.club_members;
create policy "Club owners and admins can invite members" on public.club_members for insert
  with check (public.my_club_role(club_id) in ('owner', 'admin') and role = 'member' and status = 'invited');

-- Members may accept or leave, never change their own role or move to another club.
drop policy if exists "Users can update own membership" on public.club_members;
drop policy if exists "Users can update own membership (accept invite, leave)" on public.club_members;
create policy "Users can update own membership" on public.club_members for update
  using (auth.uid() = user_id and status in ('invited', 'active')) with check (auth.uid() = user_id);
revoke update on public.club_members from anon, authenticated;
grant update (status) on public.club_members to authenticated;

drop policy if exists "Club owners can remove members" on public.club_members;
create policy "Club owners can remove members" on public.club_members for delete
  using (auth.uid() = user_id or public.my_club_role(club_id) = 'owner');

drop policy if exists "Trip posts viewable by club members" on public.trip_posts;
create policy "Trip posts viewable by club members" on public.trip_posts for select
  using (public.my_club_role(club_id) is not null);
drop policy if exists "Club members can create trip posts" on public.trip_posts;
create policy "Club members can create trip posts" on public.trip_posts for insert
  with check (public.my_club_role(club_id) is not null);

drop policy if exists "Trip RSVPs viewable by club members" on public.trip_rsvps;
create policy "Trip RSVPs viewable by club members" on public.trip_rsvps for select
  using (exists (select 1 from public.trip_posts tp where tp.id = trip_post_id and public.my_club_role(tp.club_id) is not null));
commit;
notify pgrst, 'reload schema';
