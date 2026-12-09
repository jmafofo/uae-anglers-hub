-- Hold every order's money on the platform until the buyer confirms delivery, or 7 days
-- after the carrier shows delivery (charters: 48 hours after the trip). Disputes freeze it until an admin decides.
-- Orders created before this migration keep hold_status 'none' and are never paid out here.
set lock_timeout = '5s';
begin;
alter table public.commerce_orders
  add column hold_status text not null default 'none' check (hold_status in ('none','held','releasing','released','refunding','refunded')),
  add column frozen boolean not null default false,
  add column carrier_delivered_at timestamptz,
  add column release_at timestamptz,
  add column stripe_fee_fils integer check (stripe_fee_fils >= 0), -- card fee deducted from the seller's payout
  add column stripe_transfer_id text unique,
  add column stripe_refund_id text unique,
  add column settled_at timestamptz,
  add column payout_attempts integer not null default 0,
  add column next_payout_attempt_at timestamptz not null default now(),
  add column last_payout_error text;
create index commerce_orders_payout_due on public.commerce_orders(next_payout_attempt_at) where hold_status in ('held','releasing','refunding');
create table public.commerce_disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.commerce_orders(id),
  source text not null check (source in ('buyer','card')),
  stripe_dispute_id text unique,
  opened_by uuid references public.profiles(id),
  reason text not null check (char_length(reason) between 3 and 2000),
  status text not null default 'open' check (status in ('open','released','refunded')),
  resolved_by uuid references public.profiles(id),
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index commerce_one_open_dispute on public.commerce_disputes(order_id, source) where status = 'open';
alter table public.commerce_disputes enable row level security;
create policy "Order parties read their disputes" on public.commerce_disputes for select to authenticated
  using (exists (select 1 from public.commerce_orders o where o.id = order_id and (o.buyer_id = (select auth.uid()) or o.merchant_id = (select auth.uid()))));
revoke insert, update, delete on public.commerce_disputes from anon, authenticated;

-- Money is held from the moment payment is confirmed.
create function public.hold_paid_order() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if old.status = 'awaiting_payment' and new.status = 'paid' then
    new.hold_status := 'held';
    if new.kind = 'charter' then
      select ends_at + interval '48 hours' into new.release_at from public.charter_departures where id = new.departure_id;
    end if;
  end if;
  return new;
end; $$;
create trigger commerce_hold_on_payment before update on public.commerce_orders for each row execute function public.hold_paid_order();

-- A trip moved later delays its release; moving it earlier never brings payment forward.
create function public.delay_release_for_moved_trip() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.commerce_orders set release_at = new.ends_at + interval '48 hours', updated_at = now()
   where departure_id = new.id and hold_status = 'held' and delivered_at is null and release_at is not null and release_at < new.ends_at + interval '48 hours';
  return new;
end; $$;
revoke all on function public.delay_release_for_moved_trip() from public, anon, authenticated;
create trigger commerce_trip_moved after update of ends_at on public.charter_departures for each row when (new.ends_at > old.ends_at) execute function public.delay_release_for_moved_trip();

create or replace function public.advance_commerce_order(p_order uuid,p_actor uuid,p_status text,p_carrier text default null,p_tracking text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.commerce_orders; trip_end timestamptz;
begin
 select * into o from public.commerce_orders where id=p_order for update;
 if not found then raise exception 'Order not found'; end if;
 if o.frozen then raise exception 'This order is under review'; end if;
 if p_actor=o.buyer_id and o.kind='gear' and o.status='shipped' and p_status='delivered' then
  update public.commerce_orders set status='delivered',delivered_at=now(),release_at=now(),updated_at=now() where id=o.id;
 elsif p_actor=o.buyer_id and o.kind='charter' and o.status in ('paid','completed') and o.hold_status='held' and o.delivered_at is null and p_status='delivered' then
  select ends_at into trip_end from public.charter_departures where id=o.departure_id;
  if trip_end>now() then raise exception 'Trip has not ended'; end if;
  update public.commerce_orders set status='delivered',delivered_at=now(),release_at=now(),updated_at=now() where id=o.id;
 elsif p_actor=o.merchant_id and o.kind='gear' and ((o.status='paid' and p_status='preparing') or (o.status='preparing' and p_status='shipped')) then
  if p_status='shipped' and (length(trim(coalesce(p_carrier,'')))=0 or length(trim(coalesce(p_tracking,'')))=0) then raise exception 'Carrier and tracking number required'; end if;
  update public.commerce_orders set status=p_status,carrier=left(p_carrier,100),tracking_number=left(p_tracking,150),updated_at=now() where id=o.id;
 elsif p_actor=o.merchant_id and o.kind='charter' and o.status='paid' and p_status='completed' then
  -- The operator's word never brings payment forward: the customer confirms, or 48 hours pass after the trip.
  select ends_at into trip_end from public.charter_departures where id=o.departure_id;
  if trip_end>now() then raise exception 'Trip has not ended'; end if;
  update public.commerce_orders set status='completed',updated_at=now() where id=o.id;
 else raise exception 'Transition not permitted'; end if;
 insert into public.commerce_events(order_id,event_type,actor_id) values(o.id,p_status,p_actor);
end; $$;

create function public.assert_commerce_admin(p_admin uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin if not exists(select 1 from public.profiles where id=p_admin and is_admin) then raise exception 'Admins only'; end if; end; $$;

create function public.record_carrier_delivery(p_order uuid,p_admin uuid,p_at timestamptz) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.commerce_orders;
begin
 perform public.assert_commerce_admin(p_admin);
 select * into o from public.commerce_orders where id=p_order for update;
 if not found or o.kind<>'gear' or o.status<>'shipped' or o.hold_status<>'held' then raise exception 'Only a shipped order with held payment can be marked'; end if;
 if p_at is null or p_at>now() or p_at<o.paid_at then raise exception 'Delivery time must be after payment and not in the future'; end if;
 update public.commerce_orders set carrier_delivered_at=p_at,release_at=p_at+interval '7 days',updated_at=now() where id=o.id;
 insert into public.commerce_events(order_id,event_type,actor_id,details) values(o.id,'carrier_delivered',p_admin,jsonb_build_object('at',p_at));
end; $$;

create function public.open_commerce_dispute(p_order uuid,p_buyer uuid,p_reason text) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.commerce_orders; d uuid;
begin
 select * into o from public.commerce_orders where id=p_order for update;
 if not found or o.buyer_id<>p_buyer then raise exception 'Order not found'; end if;
 if o.hold_status<>'held' then raise exception 'This payment is no longer held'; end if;
 insert into public.commerce_disputes(order_id,source,opened_by,reason) values(o.id,'buyer',p_buyer,left(trim(p_reason),2000)) returning id into d;
 update public.commerce_orders set frozen=true,updated_at=now() where id=o.id;
 insert into public.commerce_events(order_id,event_type,actor_id) values(o.id,'problem_reported',p_buyer);
 return d;
end; $$;

-- Admin decision, with or without an open dispute (e.g. a seller who never ships).
create function public.decide_commerce_order(p_order uuid,p_admin uuid,p_decision text,p_note text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.commerce_orders;
begin
 perform public.assert_commerce_admin(p_admin);
 if length(trim(coalesce(p_note,'')))<3 then raise exception 'A reason is required'; end if;
 select * into o from public.commerce_orders where id=p_order for update;
 -- A payout that is frozen or failing can also be decided; settling re-checks Stripe first.
 if not found or not (o.hold_status='held' or (o.hold_status='releasing' and (o.frozen or o.last_payout_error is not null))) then raise exception 'This payment is not held'; end if;
 if exists(select 1 from public.commerce_disputes where order_id=o.id and source='card' and status='open') then raise exception 'The card issuer is deciding this payment'; end if;
 if p_decision='release' then
  update public.commerce_orders set frozen=false,release_at=now(),next_payout_attempt_at=now(),updated_at=now() where id=o.id;
 elsif p_decision='refund' then
  update public.commerce_orders set frozen=false,hold_status='refunding',status='refund_pending',last_payout_error=null,next_payout_attempt_at=case when o.hold_status='releasing' then now()+interval '10 minutes' else now() end,updated_at=now() where id=o.id;
 else raise exception 'Unknown decision'; end if;
 update public.commerce_disputes set status=case p_decision when 'release' then 'released' else 'refunded' end,resolved_by=p_admin,resolution_note=left(trim(p_note),2000),resolved_at=now() where order_id=o.id and status='open';
 insert into public.commerce_events(order_id,event_type,actor_id) values(o.id,case p_decision when 'release' then 'admin_released' else 'admin_refunded' end,p_admin);
end; $$;

-- Card chargebacks and refunds made outside this system. Returns false when not a commerce payment.
create function public.handle_commerce_card_event(p_event text,p_type text,p_payment_intent text,p_dispute text,p_outcome text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.commerce_orders;
begin
 select * into o from public.commerce_orders where stripe_payment_intent_id=p_payment_intent for update;
 if not found then return false; end if;
 insert into public.commerce_webhooks(event_id) values(p_event) on conflict do nothing;
 if not found then return true; end if;
 if p_type='charge.dispute.created' then
  -- Stripe can deliver 'closed' before 'created'; never reopen a closed dispute.
  insert into public.commerce_disputes(order_id,source,stripe_dispute_id,reason) values(o.id,'card',p_dispute,'Card dispute: '||coalesce(nullif(p_outcome,''),'unspecified')) on conflict do nothing;
  if exists(select 1 from public.commerce_disputes where stripe_dispute_id=p_dispute and status='open') then
   update public.commerce_orders set frozen=true,updated_at=now() where id=o.id;
  end if;
 elsif p_type='charge.dispute.closed' then
  insert into public.commerce_disputes(order_id,source,stripe_dispute_id,reason,status,resolved_at) values(o.id,'card',p_dispute,'Card dispute',case when p_outcome='lost' then 'refunded' else 'released' end,now())
   on conflict (stripe_dispute_id) do update set status=excluded.status,resolved_at=now();
  if p_outcome='lost' then
   update public.commerce_orders set hold_status='refunded',status='refunded',frozen=false,settled_at=now(),updated_at=now() where id=o.id and hold_status in ('held','releasing');
  end if;
  -- A won dispute stays frozen: an admin decides what happens next.
 elsif p_type='charge.refunded' and o.hold_status in ('held','releasing') then
  update public.commerce_orders set frozen=true,updated_at=now() where id=o.id;
 end if;
 insert into public.commerce_events(order_id,event_type) values(o.id,replace(p_type,'.','_'));
 return true;
end; $$;

create function public.claim_commerce_payouts() returns setof public.commerce_orders language plpgsql security definer set search_path=public,pg_temp as $$
begin
 return query update public.commerce_orders x set hold_status=case when x.hold_status='held' then 'releasing' else x.hold_status end,
   payout_attempts=x.payout_attempts+1,next_payout_attempt_at=now()+least(interval '6 hours',interval '15 minutes'*(x.payout_attempts+1)),updated_at=now()
 where x.id in (select q.id from public.commerce_orders q where not q.frozen and q.next_payout_attempt_at<=now()
   and ((q.hold_status='held' and q.release_at<=now()) or q.hold_status in ('releasing','refunding'))
   order by q.next_payout_attempt_at limit 20 for update skip locked) returning x.*;
end; $$;
create function public.record_commerce_payout(p_order uuid,p_kind text,p_stripe_id text,p_fee integer default null) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if p_kind='release' then
  update public.commerce_orders set hold_status='released',status='completed',stripe_transfer_id=p_stripe_id,stripe_fee_fils=p_fee,settled_at=now(),last_payout_error=null,updated_at=now() where id=p_order and hold_status='releasing';
 elsif p_kind='refund' then
  update public.commerce_orders set hold_status='refunded',status='refunded',stripe_refund_id=p_stripe_id,settled_at=now(),last_payout_error=null,updated_at=now() where id=p_order and hold_status='refunding';
 else raise exception 'Unknown payout'; end if;
 if not found then raise exception 'Payout state changed'; end if;
 insert into public.commerce_events(order_id,event_type) values(p_order,case p_kind when 'release' then 'seller_paid' else 'buyer_refunded' end);
end; $$;
do $$ declare f text; begin
 foreach f in array array['assert_commerce_admin(uuid)','record_carrier_delivery(uuid,uuid,timestamptz)','open_commerce_dispute(uuid,uuid,text)','decide_commerce_order(uuid,uuid,text,text)','handle_commerce_card_event(text,text,text,text,text)','claim_commerce_payouts()','record_commerce_payout(uuid,text,text,integer)','advance_commerce_order(uuid,uuid,text,text,text)'] loop
  execute format('revoke all on function public.%s from public, anon, authenticated',f);
  execute format('grant execute on function public.%s to service_role',f);
 end loop; end $$;
commit;
notify pgrst, 'reload schema';
