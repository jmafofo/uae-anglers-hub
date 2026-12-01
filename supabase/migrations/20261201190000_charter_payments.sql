set lock_timeout = '5s';
begin;
alter table public.charter_operators add column if not exists stripe_account_id text unique, add column if not exists payouts_ready boolean not null default false,
  -- Card fees owed by an operator who cancelled (negative: owed back to them). Settled from their next deposit.
  add column if not exists owed_fils integer not null default 0;
-- Commission 10% and deposits of 25% to 40%, decided 1 December 2026. Shares are held until 48 hours after the trip and
-- Stripe holds money for at most 90 days, so a trip is booked no more than 80 days ahead.
update public.charters set deposit_percent = 40 where deposit_percent > 40;
alter table public.charters drop constraint if exists charters_deposit_check;
alter table public.charters add constraint charters_deposit_check check (deposit_percent between 25 and 40);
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
  if not public.charter_is_free(b.charter_id, s, s + (b.ends_at - b.starts_at), b.id) then raise exception 'The boat is not free on that date'; end if;
  update public.charter_bookings set status = 'rescheduling', proposed_starts_at = s, updated_at = now() where id = b.id returning * into b;
  return b;
end $$;
create table if not exists public.charter_payments (
  booking_id uuid primary key references public.charter_bookings(id),
  stripe_session_id text not null unique, stripe_account_id text not null,
  amount_fils integer not null check (amount_fils > 0),
  transfer_fils integer not null check (transfer_fils > 0 and transfer_fils <= amount_fils),
  fee_recovered_fils integer not null default 0,
  payment_intent_id text unique, charge_id text, transfer_id text, fee_fils integer,
  paid_at timestamptz,
  -- A deposit that arrived after the date was lost is returned whole.
  late boolean not null default false,
  reversal_id text, reversed_fils integer, refund_id text, refunded_fils integer, refunded_at timestamptz,
  payout_id text, payout_fils integer, paid_out_at timestamptz,
  attempts integer not null default 0, next_attempt_at timestamptz not null default now(), last_error text, alerted_at timestamptz
);
create table if not exists public.charter_webhooks (event_id text primary key, created_at timestamptz not null default now());
alter table public.charter_payments enable row level security;
alter table public.charter_webhooks enable row level security;
revoke all on public.charter_payments, public.charter_webhooks from public, anon, authenticated;
grant select, insert, update, delete on public.charter_payments, public.charter_webhooks to service_role;

create or replace function public.record_charter_deposit(p_event text, p_session text, p_amount integer, p_currency text, p_intent text, p_charge text, p_transfer text, p_fee integer)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.charter_payments;
begin
  select * into p from public.charter_payments where stripe_session_id = p_session for update;
  if not found then raise exception 'Unknown payment'; end if;
  if p_amount is distinct from p.amount_fils or p_currency is distinct from 'aed' then raise exception 'Payment amount mismatch'; end if;
  insert into public.charter_webhooks (event_id) values (p_event) on conflict do nothing;
  if not found or p.paid_at is not null then return 'duplicate'; end if;
  update public.charter_operators o set owed_fils = o.owed_fils - p.fee_recovered_fils from public.charter_bookings b where b.id = p.booking_id and o.user_id = b.operator_id;
  update public.charter_payments set paid_at = now(), payment_intent_id = p_intent, charge_id = p_charge, transfer_id = p_transfer, fee_fils = p_fee where booking_id = p.booking_id;
  begin
    perform public.confirm_charter_deposit(p.booking_id, p_amount);
  exception when raise_exception then
    update public.charter_payments set late = true where booking_id = p.booking_id;
    return 'late';
  end;
  return 'confirmed';
end $$;

-- When a deposit has gone back, the operator who cancelled or did not turn up owes its card fee, and a fee taken from a deposit that was
-- itself returned is owed again.
create or replace function public.settle_charter_fee() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare b public.charter_bookings; due integer := 0;
begin
  if new.refunded_at is null or old.refunded_at is not null then return new; end if;
  select * into b from public.charter_bookings where id = new.booking_id;
  -- Cancelling, or a full refund decided after a reported trip (not turning up), costs the operator the card fee.
  if not new.late and (b.cancelled_by = 'operator' or exists (select 1 from public.charter_reports r where r.booking_id = b.id and r.outcome = 'full')) then due := coalesce(new.fee_fils, 0); end if;
  if new.late then due := due + new.fee_recovered_fils;
  elsif new.fee_recovered_fils > 0 then due := due + greatest(new.fee_recovered_fils - b.operator_keeps_fils, 0);
  elsif new.fee_recovered_fils < 0 and b.operator_keeps_fils = 0 then due := due + new.fee_recovered_fils; end if;
  if due <> 0 then update public.charter_operators set owed_fils = owed_fils + due where user_id = b.operator_id; end if;
  return new;
end $$;
drop trigger if exists charter_fee_settle on public.charter_payments;
create trigger charter_fee_settle after update on public.charter_payments for each row execute function public.settle_charter_fee();

-- Money still to move: refunds owed first, then operators' shares once the time to report a problem has passed.
create or replace function public.claim_charter_money(p_limit integer, p_hours_after integer)
returns table (booking_id uuid, job text, transfer_id text, charge_id text, stripe_account_id text, amount integer, reverse_fils integer, reversal_id text)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return query
  with due as (
    select p.booking_id as id,
      case when p.late or b.refund_fils is not null and p.refunded_at is null and (b.refund_fils > 0 or greatest(b.operator_keeps_fils - p.fee_recovered_fils, 0) < p.transfer_fils) then 'refund' else 'payout' end as j,
      case when p.late then p.amount_fils when b.refund_fils is not null then b.refund_fils else 0 end as back,
      case when p.late then 0 when b.refund_fils is not null then least(greatest(b.operator_keeps_fils - p.fee_recovered_fils, 0), p.transfer_fils) else p.transfer_fils end as keeps
    from public.charter_payments p join public.charter_bookings b on b.id = p.booking_id
    where p.paid_at is not null and p.next_attempt_at <= now() and (
      (p.refunded_at is null and (p.late or (b.refund_fils is not null and (b.refund_fils > 0 or greatest(b.operator_keeps_fils - p.fee_recovered_fils, 0) < p.transfer_fils))))
      or (p.paid_out_at is null and not p.late
        and (b.refund_fils is null or p.refunded_at is not null or (b.refund_fils = 0 and greatest(b.operator_keeps_fils - p.fee_recovered_fils, 0) >= p.transfer_fils))
        and coalesce(b.operator_keeps_fils, 1) > 0
        and not exists (select 1 from public.charter_reports r where r.booking_id = b.id and r.outcome is null)
        and (b.status = 'cancelled' or (b.status in ('confirmed', 'completed') and b.ends_at <= now() - p_hours_after * interval '1 hour'))))
    order by p.next_attempt_at limit least(greatest(p_limit, 0), 50) for update of p skip locked
  ), taken as (
    update public.charter_payments p set attempts = p.attempts + 1, next_attempt_at = now() + interval '30 minutes' from due where p.booking_id = due.id returning p.*
  )
  select t.booking_id, d.j, t.transfer_id, t.charge_id, t.stripe_account_id,
    case when d.j = 'refund' then d.back else d.keeps end, case when d.j = 'refund' then t.transfer_fils - d.keeps else 0 end, t.reversal_id
  from taken t join due d on d.id = t.booking_id;
end $$;
do $$ declare f text; begin
  foreach f in array array['settle_charter_fee()', 'record_charter_deposit(text,text,integer,text,text,text,text,integer)', 'claim_charter_money(integer,integer)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';
