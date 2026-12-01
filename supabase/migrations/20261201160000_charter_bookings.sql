set lock_timeout = '5s';
begin;
create table if not exists public.charter_bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('CH-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  request_key uuid not null,
  charter_id uuid not null references public.charters(id),
  trip_id uuid not null references public.charter_trips(id),
  guest_id uuid not null references public.profiles(id),
  operator_id uuid not null references public.charter_operators(user_id),
  boat_name text not null, trip_name text not null,
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  guests integer not null check (guests between 1 and 50),
  note text not null default '' check (length(note) <= 1000),
  -- Fixed when requested, so a later price change never alters a booking.
  price_fils integer not null check (price_fils > 0),
  deposit_fils integer not null check (deposit_fils > 0 and deposit_fils <= price_fils),
  commission_fils integer not null check (commission_fils >= 0 and commission_fils <= deposit_fils),
  status text not null default 'requested' check (status in ('requested', 'accepted', 'confirmed', 'rescheduling', 'declined', 'expired', 'cancelled', 'completed')),
  expires_at timestamptz,
  proposed_starts_at timestamptz,
  cancelled_by text check (cancelled_by in ('guest', 'operator', 'weather')),
  refund_fils integer, operator_keeps_fils integer, platform_keeps_fils integer,
  confirmed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (guest_id, request_key),
  check (refund_fils is null or refund_fils + operator_keeps_fils + platform_keeps_fils = deposit_fils)
);
create index if not exists charter_bookings_guest_ix on public.charter_bookings (guest_id, starts_at desc);
create index if not exists charter_bookings_operator_ix on public.charter_bookings (operator_id, starts_at desc);
create index if not exists charter_bookings_boat_ix on public.charter_bookings (charter_id, starts_at) where status in ('accepted', 'confirmed');
create index if not exists charter_bookings_expiry_ix on public.charter_bookings (expires_at) where status in ('requested', 'accepted');
create table if not exists public.charter_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.charter_bookings(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  body text not null check (length(body) between 1 and 2000), created_at timestamptz not null default now()
);
create index if not exists charter_messages_booking_ix on public.charter_messages (booking_id, created_at);
create table if not exists public.charter_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.charter_bookings(id),
  charter_id uuid not null references public.charters(id),
  guest_id uuid not null references public.profiles(id),
  rating integer not null check (rating between 1 and 5),
  body text not null check (length(body) between 10 and 2000),
  reply text check (length(reply) <= 1000), replied_at timestamptz,
  hidden boolean not null default false, created_at timestamptz not null default now()
);
create index if not exists charter_reviews_charter_ix on public.charter_reviews (charter_id, created_at desc);
create table if not exists public.charter_reports (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.charter_bookings(id),
  guest_id uuid not null references public.profiles(id),
  body text not null check (length(body) between 10 and 2000),
  outcome text check (outcome in ('full', 'half', 'none')), note text check (length(note) <= 1000),
  decided_by uuid references public.profiles(id), decided_at timestamptz, created_at timestamptz not null default now()
);
alter table public.charter_reports enable row level security;
revoke all on public.charter_reports from public, anon, authenticated;
grant select, insert, update, delete on public.charter_reports to service_role;
alter table public.charter_bookings enable row level security;
alter table public.charter_messages enable row level security;
alter table public.charter_reviews enable row level security;
revoke all on public.charter_bookings, public.charter_messages, public.charter_reviews from public, anon, authenticated;
grant select, insert, update, delete on public.charter_bookings, public.charter_messages, public.charter_reviews to service_role;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'new_thread', 'new_reply', 'new_message', 'mention', 'catch_comment',
  'club_invite', 'club_join', 'trip_rsvp', 'event_reminder', 'crown_crowned', 'crown_dethroned',
  'suggestion_status', 'charter_booking'));

-- Dates the boat cannot take: blocked by the operator, or held by another booking.
create or replace function public.charter_is_free(p_charter uuid, p_from timestamptz, p_to timestamptz, p_except uuid default null)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select not exists (select 1 from public.charter_blocks b where b.charter_id = p_charter
      and b.starts_on <= ((p_to - interval '1 second') at time zone 'Asia/Dubai')::date and b.ends_on >= (p_from at time zone 'Asia/Dubai')::date)
    and not exists (select 1 from public.charter_bookings x where x.charter_id = p_charter and x.id is distinct from p_except
      and (x.status = 'confirmed' or (x.status = 'accepted' and x.expires_at > now()))
      and tstzrange(x.starts_at, x.ends_at, '[)') && tstzrange(p_from, p_to, '[)'))
$$;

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
  if (select count(*) from public.charter_operator_documents d where d.user_id = c.operator_id and d.expires_on >= p_date) < 4 then raise exception 'This boat is not taking bookings for that date'; end if;
  if c.operator_id = p_guest then raise exception 'You cannot book your own boat'; end if;
  if p_guests is null or p_guests < 1 or p_guests > t.max_guests then raise exception 'This trip takes up to % guests', t.max_guests; end if;
  s := (p_date + t.start_time) at time zone 'Asia/Dubai'; e := s + t.hours * interval '1 hour';
  if s < now() + c.notice_hours * interval '1 hour' or s <= now() then raise exception 'This boat needs at least % hours notice', greatest(c.notice_hours, 1); end if;
  if s > now() + interval '365 days' then raise exception 'Choose a date within a year'; end if;
  if not public.charter_is_free(c.id, s, e) then raise exception 'The boat is not free on that date'; end if;
  if (select count(*) from public.charter_bookings where guest_id = p_guest and status in ('requested', 'accepted') and expires_at > now()) >= 5 then raise exception 'You have five open requests. Wait for an answer or cancel one'; end if;
  if exists (select 1 from public.charter_bookings where guest_id = p_guest and charter_id = c.id and status = 'requested' and expires_at > now() and tstzrange(starts_at, ends_at, '[)') && tstzrange(s, e, '[)')) then raise exception 'You have already asked for this boat then'; end if;
  dep := round(t.price_fils::numeric * c.deposit_percent / 100); com := round(t.price_fils::numeric * 750 / 10000);
  insert into public.charter_bookings (request_key, charter_id, trip_id, guest_id, operator_id, boat_name, trip_name, starts_at, ends_at, guests, note, price_fils, deposit_fils, commission_fils, status, expires_at)
  values (p_key, c.id, t.id, p_guest, c.operator_id, c.name, t.name, s, e, p_guests, left(coalesce(p_note, ''), 1000), t.price_fils, dep, com,
    case when c.instant_book then 'accepted' else 'requested' end, least(now() + interval '24 hours', s)) returning * into b;
  return b;
end $$;

-- Accepting holds the date while the guest pays the deposit, and turns down others asking for the same time.
create or replace function public.decide_charter(p_operator uuid, p_booking uuid, p_accept boolean)
returns setof public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings;
begin
  select * into b from public.charter_bookings where id = p_booking and operator_id = p_operator;
  if not found then raise exception 'Booking not found'; end if;
  perform pg_advisory_xact_lock(hashtextextended(b.charter_id::text, 1));
  select * into b from public.charter_bookings where id = p_booking for update;
  if b.status <> 'requested' or b.expires_at <= now() then raise exception 'This request is no longer open'; end if;
  if not p_accept then
    return query update public.charter_bookings set status = 'declined', expires_at = null, updated_at = now() where id = b.id returning *;
    return;
  end if;
  if not exists (select 1 from public.charter_operators o where o.user_id = p_operator and o.status = 'approved') then raise exception 'Your account is not approved'; end if;
  if not public.charter_is_free(b.charter_id, b.starts_at, b.ends_at, b.id) then raise exception 'The boat is already booked or blocked then'; end if;
  return query update public.charter_bookings set status = 'accepted', expires_at = least(now() + interval '24 hours', starts_at), updated_at = now() where id = b.id returning *;
  return query update public.charter_bookings set status = 'declined', expires_at = null, updated_at = now()
    where charter_id = b.charter_id and status = 'requested' and id <> b.id and tstzrange(starts_at, ends_at, '[)') && tstzrange(b.starts_at, b.ends_at, '[)') returning *;
end $$;

-- Called only once the deposit has been received.
create or replace function public.confirm_charter_deposit(p_booking uuid, p_amount integer)
returns public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings;
begin
  select * into b from public.charter_bookings where id = p_booking;
  if not found then raise exception 'Booking not found'; end if;
  perform pg_advisory_xact_lock(hashtextextended(b.charter_id::text, 1));
  select * into b from public.charter_bookings where id = p_booking for update;
  if b.status = 'confirmed' then return b; end if;
  if p_amount is distinct from b.deposit_fils then raise exception 'Deposit amount mismatch'; end if;
  if b.status <> 'accepted' or not public.charter_is_free(b.charter_id, b.starts_at, b.ends_at, b.id) then raise exception 'This booking can no longer be confirmed'; end if;
  update public.charter_bookings set status = 'confirmed', confirmed_at = now(), expires_at = null, updated_at = now() where id = b.id returning * into b;
  return b;
end $$;

-- The owner's rules of 1 December 2026, counted in UAE calendar days. Matches lib/charter-portal.ts.
create or replace function public.cancel_charter(p_actor uuid, p_booking uuid)
returns public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings; days integer; back integer; op integer; pl integer; who text;
begin
  select * into b from public.charter_bookings where id = p_booking and p_actor in (guest_id, operator_id) for update;
  if not found then raise exception 'Booking not found'; end if;
  who := case when p_actor = b.guest_id then 'guest' else 'operator' end;
  if b.status in ('requested', 'accepted') then
    if who = 'operator' and b.status = 'requested' then raise exception 'Decline the request instead'; end if;
    update public.charter_bookings set status = 'cancelled', cancelled_by = who, expires_at = null, updated_at = now() where id = b.id returning * into b;
    return b;
  end if;
  if b.status = 'rescheduling' then
    back := b.deposit_fils; op := 0; pl := 0; who := 'weather';
  elsif b.status = 'confirmed' then
    if b.ends_at <= now() or (who = 'guest' and b.starts_at <= now()) then raise exception 'The trip has already started'; end if;
    days := (b.starts_at at time zone 'Asia/Dubai')::date - (now() at time zone 'Asia/Dubai')::date;
    if who = 'operator' or days >= 3 then back := b.deposit_fils; op := 0; pl := 0;
    elsif days = 2 then op := b.deposit_fils / 2; back := b.deposit_fils - op; pl := 0;
    else back := 0; op := b.deposit_fils - b.commission_fils; pl := b.commission_fils; end if;
  else raise exception 'This booking cannot be cancelled'; end if;
  update public.charter_bookings set status = 'cancelled', cancelled_by = who, refund_fils = back, operator_keeps_fils = op, platform_keeps_fils = pl, proposed_starts_at = null, updated_at = now() where id = b.id returning * into b;
  return b;
end $$;

-- Weather: the operator offers another date; the deposit stays with the booking.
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
  if s <= now() or s > now() + interval '365 days' then raise exception 'Choose a date within the next year'; end if;
  if s = b.starts_at then raise exception 'Choose a different date'; end if;
  if not public.charter_is_free(b.charter_id, s, s + (b.ends_at - b.starts_at), b.id) then raise exception 'The boat is not free on that date'; end if;
  update public.charter_bookings set status = 'rescheduling', proposed_starts_at = s, updated_at = now() where id = b.id returning * into b;
  return b;
end $$;
create or replace function public.accept_charter_date(p_guest uuid, p_booking uuid)
returns public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings;
begin
  select * into b from public.charter_bookings where id = p_booking and guest_id = p_guest;
  if not found then raise exception 'Booking not found'; end if;
  perform pg_advisory_xact_lock(hashtextextended(b.charter_id::text, 1));
  select * into b from public.charter_bookings where id = p_booking for update;
  if b.status <> 'rescheduling' or b.proposed_starts_at is null or b.proposed_starts_at <= now() then raise exception 'There is no new date to accept'; end if;
  if not public.charter_is_free(b.charter_id, b.proposed_starts_at, b.proposed_starts_at + (b.ends_at - b.starts_at), b.id) then raise exception 'That date has just been taken. Ask the operator for another'; end if;
  update public.charter_bookings set status = 'confirmed', ends_at = proposed_starts_at + (ends_at - starts_at), starts_at = proposed_starts_at, proposed_starts_at = null, updated_at = now() where id = b.id returning * into b;
  return b;
end $$;

create or replace function public.tidy_charter_bookings()
returns setof public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return query update public.charter_bookings set status = 'expired', expires_at = null, updated_at = now() where status in ('requested', 'accepted') and expires_at <= now() returning *;
  return query update public.charter_bookings set status = 'completed', updated_at = now() where status = 'confirmed' and ends_at <= now() returning *;
end $$;

create or replace function public.review_charter(p_guest uuid, p_booking uuid, p_rating integer, p_body text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings; r uuid;
begin
  select * into b from public.charter_bookings where id = p_booking and guest_id = p_guest;
  if not found then raise exception 'Booking not found'; end if;
  if b.status <> 'completed' then raise exception 'You can review after the trip'; end if;
  if b.ends_at < now() - interval '60 days' then raise exception 'Reviews close 60 days after the trip'; end if;
  insert into public.charter_reviews (booking_id, charter_id, guest_id, rating, body) values (b.id, b.charter_id, p_guest, p_rating, p_body) on conflict (booking_id) do nothing returning id into r;
  if r is null then raise exception 'You have already reviewed this trip'; end if;
  return r;
end $$;
-- From the start of the trip until 48 hours after it ends. The site owner decides the refund.
create or replace function public.report_charter(p_guest uuid, p_booking uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings; r uuid;
begin
  select * into b from public.charter_bookings where id = p_booking and guest_id = p_guest for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.status not in ('confirmed', 'completed') or b.starts_at > now() then raise exception 'You can report a problem once the trip is due to start'; end if;
  if b.ends_at < now() - interval '48 hours' then raise exception 'Reports close 48 hours after the trip'; end if;
  insert into public.charter_reports (booking_id, guest_id, body) values (b.id, p_guest, p_body) on conflict (booking_id) do nothing returning id into r;
  if r is null then raise exception 'You have already reported this trip'; end if;
  return r;
end $$;
create or replace function public.decide_charter_report(p_admin uuid, p_report uuid, p_outcome text, p_note text)
returns public.charter_bookings language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.charter_reports; b public.charter_bookings; back integer; op integer; pl integer;
begin
  if not exists (select 1 from public.profiles where id = p_admin and is_admin) then raise exception 'Admins only'; end if;
  if p_outcome not in ('full', 'half', 'none') then raise exception 'Choose an outcome'; end if;
  select * into r from public.charter_reports where id = p_report for update;
  if not found then raise exception 'Report not found'; end if;
  if r.outcome is not null then raise exception 'Already decided'; end if;
  select * into b from public.charter_bookings where id = r.booking_id for update;
  if p_outcome = 'full' then back := b.deposit_fils; op := 0; pl := 0;
  elsif p_outcome = 'half' then op := b.deposit_fils / 2; back := b.deposit_fils - op; pl := 0;
  else back := 0; op := b.deposit_fils - b.commission_fils; pl := b.commission_fils; end if;
  update public.charter_reports set outcome = p_outcome, note = nullif(p_note, ''), decided_by = p_admin, decided_at = now() where id = r.id;
  update public.charter_bookings set refund_fils = back, operator_keeps_fils = op, platform_keeps_fils = pl, updated_at = now() where id = b.id returning * into b;
  return b;
end $$;
do $$ declare f text; begin
  foreach f in array array['charter_is_free(uuid,timestamptz,timestamptz,uuid)', 'request_charter(uuid,uuid,uuid,date,integer,text)', 'decide_charter(uuid,uuid,boolean)', 'confirm_charter_deposit(uuid,integer)', 'cancel_charter(uuid,uuid)', 'propose_charter_date(uuid,uuid,date)', 'accept_charter_date(uuid,uuid)', 'tidy_charter_bookings()', 'review_charter(uuid,uuid,integer,text)', 'report_charter(uuid,uuid,text)', 'decide_charter_report(uuid,uuid,text,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';
