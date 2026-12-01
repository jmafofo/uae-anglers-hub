set lock_timeout = '5s';
begin;
-- Admission documents, 1 December 2026. A charter business gives its trade licence; every boat its navigation
-- certificate, insurance, safe manning document and captain's licence. Each document is checked on its own, so a renewal does not
-- take a live boat down while it waits, and an expired one does.
do $$ begin
  if exists (select 1 from public.charter_operator_documents where kind not in ('trade_licence', 'navigation', 'insurance', 'safe_manning', 'captain_licence')) then raise exception 'Documents of the old kinds exist: move them first'; end if;
end $$;
alter table public.charter_operator_documents
  add column if not exists charter_id uuid references public.charters(id) on delete cascade,
  add column if not exists status text not null default 'pending',
  add column if not exists note text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;
alter table public.charter_operator_documents drop constraint if exists charter_operator_documents_kind_check;
alter table public.charter_operator_documents drop constraint if exists charter_operator_documents_user_id_kind_key;
alter table public.charter_operator_documents drop constraint if exists charter_documents_check;
alter table public.charter_operator_documents add constraint charter_documents_check check (
  kind in ('trade_licence', 'navigation', 'insurance', 'safe_manning', 'captain_licence') and status in ('pending', 'approved', 'rejected', 'replaced')
  and (kind = 'trade_licence') = (charter_id is null));
drop index if exists public.charter_documents_one_pending;
create unique index charter_documents_one_pending on public.charter_operator_documents (user_id, kind, coalesce(charter_id, '00000000-0000-0000-0000-000000000000'::uuid)) where status = 'pending';

create or replace function public.charter_licensed(p_charter uuid, p_date date)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select count(distinct d.kind) = 5 from public.charters c join public.charter_operator_documents d on d.user_id = c.operator_id
   where c.id = p_charter and d.status = 'approved' and d.expires_on >= p_date and (d.charter_id = c.id or d.kind = 'trade_licence')
$$;
create or replace function public.check_charter_publish() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.status = 'published' then
    if not exists (select 1 from public.charter_operators o where o.user_id = new.operator_id and o.status = 'approved') then raise exception 'Operator is not approved'; end if;
    if (tg_op = 'INSERT' or old.status is distinct from 'published') and not public.charter_licensed(new.id, (now() at time zone 'Asia/Dubai')::date) then raise exception 'The trade licence, navigation certificate, insurance, safe manning document and captain''s licence must all be approved and in date'; end if;
  end if;
  return new;
end $$;

-- Approves or refuses one document. An approved one takes the place of the last.
create or replace function public.review_charter_document(p_admin uuid, p_document uuid, p_approve boolean, p_note text)
returns public.charter_operator_documents language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.charter_operator_documents;
begin
  if not exists (select 1 from public.profiles where id = p_admin and is_admin) then raise exception 'Admins only'; end if;
  select * into d from public.charter_operator_documents where id = p_document for update;
  if not found or d.status <> 'pending' then raise exception 'This document is no longer waiting'; end if;
  if p_approve and d.expires_on < (now() at time zone 'Asia/Dubai')::date then raise exception 'This document has expired'; end if;
  if not p_approve and length(trim(coalesce(p_note, ''))) < 5 then raise exception 'Say what needs to change'; end if;
  if p_approve then update public.charter_operator_documents set status = 'replaced' where user_id = d.user_id and kind = d.kind and charter_id is not distinct from d.charter_id and status = 'approved'; end if;
  update public.charter_operator_documents set status = case when p_approve then 'approved' else 'rejected' end, note = nullif(trim(p_note), ''), reviewed_by = p_admin, reviewed_at = now() where id = d.id returning * into d;
  return d;
end $$;

create or replace function public.review_charter_operator(p_user uuid, p_admin uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.charter_operators; today date := (now() at time zone 'Asia/Dubai')::date;
begin
  select * into o from public.charter_operators where user_id = p_user for update;
  if not found then raise exception 'Operator not found'; end if;
  if not ((p_status in ('approved', 'rejected') and o.status = 'submitted') or (p_status = 'suspended' and o.status = 'approved') or (p_status = 'approved' and o.status = 'suspended')) then raise exception 'That change is not possible from %', o.status; end if;
  if p_status = 'approved' then
    if not exists (select 1 from public.charter_operator_documents d where d.user_id = p_user and d.kind = 'trade_licence' and d.status = 'approved' and d.expires_on >= today) then raise exception 'Approve the trade licence first'; end if;
    if not exists (select 1 from public.charters c where c.operator_id = p_user and public.charter_licensed(c.id, today)) then raise exception 'Approve the navigation certificate, insurance, safe manning document and captain''s licence of at least one boat first'; end if;
  end if;
  update public.charter_operators set status = p_status, review_note = nullif(p_note, ''), reviewed_at = now(), reviewed_by = p_admin where user_id = p_user;
  if p_status = 'suspended' then update public.charters set status = 'paused' where operator_id = p_user and status = 'published'; end if;
end $$;

create or replace function public.request_charter(p_guest uuid, p_key uuid, p_trip uuid, p_date date, p_guests integer, p_note text)
returns public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings; t public.charter_trips; c public.charters; s timestamptz; e timestamptz; dep integer; com integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_guest::text, 7));
  select * into b from public.charter_bookings where guest_id = p_guest and request_key = p_key;
  if found then return b; end if;
  select * into t from public.charter_trips where id = p_trip and is_active;
  if not found then raise exception 'This trip is no longer offered'; end if;
  perform pg_advisory_xact_lock(hashtextextended(t.charter_id::text, 1));
  select * into c from public.charters where id = t.charter_id and status = 'published';
  if not found or not exists (select 1 from public.charter_operators o where o.user_id = c.operator_id and o.status = 'approved') then raise exception 'This boat is not taking bookings'; end if;
  if not public.charter_licensed(c.id, p_date) then raise exception 'This boat is not taking bookings for that date'; end if;
  if c.operator_id = p_guest then raise exception 'You cannot book your own boat'; end if;
  if p_guests is null or p_guests < 1 or p_guests > t.max_guests then raise exception 'This trip takes up to % guests', t.max_guests; end if;
  s := (p_date + t.start_time) at time zone 'Asia/Dubai'; e := s + t.hours * interval '1 hour';
  if s < now() + c.notice_hours * interval '1 hour' or s <= now() then raise exception 'This boat needs at least % hours notice', greatest(c.notice_hours, 1); end if;
  if s > now() + interval '80 days' then raise exception 'Choose a date within the next 80 days'; end if;
  if not public.charter_is_free(c.id, s, e) then raise exception 'The boat is not free on that date'; end if;
  if (select count(*) from public.charter_bookings where guest_id = p_guest and status in ('requested', 'accepted') and expires_at > now()) >= 5 then raise exception 'You have five open requests. Wait for an answer or cancel one'; end if;
  if exists (select 1 from public.charter_bookings where guest_id = p_guest and charter_id = c.id and status = 'requested' and expires_at > now() and tstzrange(starts_at, ends_at, '[)') && tstzrange(s, e, '[)')) then raise exception 'You have already asked for this boat then'; end if;
  dep := round(t.price_fils::numeric * c.deposit_percent / 100); com := round(t.price_fils::numeric * 1000 / 10000);
  insert into public.charter_bookings (request_key, charter_id, trip_id, guest_id, operator_id, boat_name, trip_name, starts_at, ends_at, guests, note, price_fils, deposit_fils, commission_fils, status, expires_at)
  values (p_key, c.id, t.id, p_guest, c.operator_id, c.name, t.name, s, e, p_guests, left(coalesce(p_note, ''), 1000), t.price_fils, dep, com,
    case when c.instant_book then 'accepted' else 'requested' end, least(now() + interval '24 hours', s)) returning * into b;
  return b;
end $$;

create or replace function public.propose_charter_date(p_operator uuid, p_booking uuid, p_date date)
returns public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings; s timestamptz;
begin
  select * into b from public.charter_bookings where id = p_booking and operator_id = p_operator;
  if not found then raise exception 'Booking not found'; end if;
  perform pg_advisory_xact_lock(hashtextextended(b.charter_id::text, 1));
  select * into b from public.charter_bookings where id = p_booking for update;
  if not (b.status = 'rescheduling' or (b.status = 'confirmed' and b.ends_at > now())) then raise exception 'This booking cannot be moved'; end if;
  s := (p_date + (b.starts_at at time zone 'Asia/Dubai')::time) at time zone 'Asia/Dubai';
  if s <= now() or s > coalesce(b.confirmed_at, now()) + interval '80 days' then raise exception 'Choose a date within 80 days of the deposit'; end if;
  if s = b.starts_at then raise exception 'Choose a different date'; end if;
  if not public.charter_licensed(b.charter_id, p_date) then raise exception 'A licence or certificate expires before that date'; end if;
  if not public.charter_is_free(b.charter_id, s, s + (b.ends_at - b.starts_at), b.id) then raise exception 'The boat is not free on that date'; end if;
  update public.charter_bookings set status = 'rescheduling', proposed_starts_at = s, updated_at = now() where id = b.id returning * into b;
  return b;
end $$;

-- Takes down boats whose documents have run out.
create or replace function public.pause_unlicensed_charters()
returns setof public.charters language sql volatile security definer set search_path = public, pg_temp as $$
  update public.charters c set status = 'paused', review_note = 'A licence or certificate has expired. Upload the new one to go live again.'
   where c.status = 'published' and not public.charter_licensed(c.id, (now() at time zone 'Asia/Dubai')::date) returning c.*
$$;

-- Dealers: a trade licence that covers the goods they show.
create table if not exists public.dealer_licences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_name text not null check (length(business_name) between 2 and 100),
  licence_no text not null check (length(licence_no) between 3 and 60),
  activities text not null check (length(activities) between 5 and 1000),
  requested text[] not null check (cardinality(requested) > 0 and requested <@ array['Rod', 'Reel', 'Lure', 'Accessories', 'Boat', 'Other']),
  covered text[] not null default '{}' check (covered <@ requested),
  path text not null, expires_on date not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'replaced')),
  note text, reviewed_by uuid references public.profiles(id) on delete set null, reviewed_at timestamptz,
  declared_at timestamptz not null default now(), created_at timestamptz not null default now(),
  check (status <> 'approved' or cardinality(covered) > 0)
);
create unique index if not exists dealer_licences_one_pending on public.dealer_licences (user_id) where status = 'pending';
create index if not exists dealer_licences_user_ix on public.dealer_licences (user_id, status);
alter table public.dealer_licences enable row level security;
revoke all on public.dealer_licences from public, anon, authenticated;
grant select, insert, update, delete on public.dealer_licences to service_role;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('dealer-documents', 'dealer-documents', false, 4000000, array['application/pdf', 'image/jpeg', 'image/png']) on conflict (id) do nothing;

create or replace function public.dealer_covered(p_user uuid)
returns text[] language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select covered from public.dealer_licences where user_id = p_user and status = 'approved' and expires_on >= (now() at time zone 'Asia/Dubai')::date order by reviewed_at desc limit 1), '{}')
$$;
alter table public.listings add column if not exists paused_for_licence boolean not null default false;
create or replace function public.check_dealer_goods() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Only the site itself may clear or set the pause; members cannot.
  if current_setting('uaeangler.licence_sync', true) is distinct from 'on' then
    new.paused_for_licence := case when tg_op = 'INSERT' then false else old.paused_for_licence end;
  end if;
  if new.is_active and exists (select 1 from public.profiles p where p.id = new.user_id and p.subscription_tier = 'business')
    and (tg_op = 'INSERT' or not old.is_active or new.category is distinct from old.category or new.user_id is distinct from old.user_id)
    and not (new.category = any (public.dealer_covered(new.user_id))) then
    raise exception 'Your approved trade licence does not cover %. Update your licence under Sell as a Dealer.', coalesce(new.category, 'these goods');
  end if;
  return new;
end $$;
drop trigger if exists ab_dealer_goods on public.listings;
create trigger ab_dealer_goods before insert or update on public.listings for each row execute function public.check_dealer_goods();

-- Hides dealers' goods their licence no longer covers, brings back those it covers again, and keeps the badge right.
create or replace function public.sync_dealer_licences()
returns table (user_id uuid, paused integer) language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform set_config('uaeangler.licence_sync', 'on', true);
  update public.listings l set is_active = true, paused_for_licence = false from public.profiles p
   where p.id = l.user_id and l.paused_for_licence and not l.is_sold and p.subscription_tier = 'business' and l.category = any (public.dealer_covered(l.user_id));
  update public.profiles p set verified_retailer = (cardinality(public.dealer_covered(p.id)) > 0)
   where p.subscription_tier = 'business' and coalesce(p.verified_retailer, false) is distinct from (cardinality(public.dealer_covered(p.id)) > 0);
  return query with hit as (
    update public.listings l set is_active = false, paused_for_licence = true from public.profiles p
     where p.id = l.user_id and p.subscription_tier = 'business' and l.is_active and not (l.category = any (public.dealer_covered(l.user_id))) returning l.user_id)
  select h.user_id, count(*)::integer from hit h group by h.user_id;
  perform set_config('uaeangler.licence_sync', 'off', true);
end $$;
create or replace function public.review_dealer_licence(p_admin uuid, p_licence uuid, p_covered text[], p_note text)
returns public.dealer_licences language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.dealer_licences; ok boolean := cardinality(coalesce(p_covered, '{}')) > 0;
begin
  if not exists (select 1 from public.profiles where id = p_admin and is_admin) then raise exception 'Admins only'; end if;
  select * into d from public.dealer_licences where id = p_licence for update;
  if not found or d.status <> 'pending' then raise exception 'This licence is no longer waiting'; end if;
  if ok and d.expires_on < (now() at time zone 'Asia/Dubai')::date then raise exception 'This licence has expired'; end if;
  if ok and not (p_covered <@ d.requested) then raise exception 'Choose only goods the dealer asked for'; end if;
  if not ok and length(trim(coalesce(p_note, ''))) < 5 then raise exception 'Say what needs to change'; end if;
  if ok then update public.dealer_licences set status = 'replaced' where user_id = d.user_id and status = 'approved'; end if;
  update public.dealer_licences set status = case when ok then 'approved' else 'rejected' end, covered = case when ok then p_covered else '{}' end, note = nullif(trim(p_note), ''), reviewed_by = p_admin, reviewed_at = now() where id = d.id returning * into d;
  perform public.sync_dealer_licences();
  return d;
end $$;
do $$ declare f text; begin
  foreach f in array array['charter_licensed(uuid,date)', 'review_charter_document(uuid,uuid,boolean,text)', 'review_charter_operator(uuid,uuid,text,text)', 'request_charter(uuid,uuid,uuid,date,integer,text)', 'propose_charter_date(uuid,uuid,date)', 'pause_unlicensed_charters()', 'dealer_covered(uuid)', 'check_dealer_goods()', 'sync_dealer_licences()', 'review_dealer_licence(uuid,uuid,text[],text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';
