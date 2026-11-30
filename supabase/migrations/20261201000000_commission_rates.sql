-- Commission: charters 7.5%, gear from individuals 10%, gear from dealers none.
-- Each order keeps the rate it was made with, so a later change never breaks past orders.
set lock_timeout = '5s';
begin;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.commerce_orders'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) ~ 'commission_bps' and pg_get_constraintdef(oid) !~ 'commission_fils' loop
    execute format('alter table public.commerce_orders drop constraint %I', c);
  end loop;
end $$;
alter table public.commerce_orders add constraint commerce_orders_commission_rate
  check (commission_bps between 0 and 3000 and not (kind = 'gear' and seller_class = 'dealer' and commission_bps <> 0));

create or replace function public.reserve_commerce_order(p_buyer uuid,p_request uuid,p_kind text,p_item uuid,p_quantity integer)
returns public.commerce_orders language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.commerce_orders; m public.commerce_merchants; l public.listings; d public.charter_departures; total integer; title_value text; rate integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_buyer::text||p_request::text,0));
  select * into o from public.commerce_orders where buyer_id=p_buyer and request_key=p_request;
  if found then return o; end if;
  if p_quantity is null or p_quantity not between 1 and 20 then raise exception 'Invalid quantity'; end if;
  if p_kind='gear' then
    select * into l from public.listings where id=p_item for update;
    if not found or not l.is_active or l.is_sold or l.price is null or l.price<=0 or l.stock_quantity<p_quantity or coalesce(array_length(l.photos,1),0)=0 then raise exception 'Product is unavailable'; end if;
    select * into m from public.commerce_merchants where user_id=l.user_id and enabled;
    if not found or m.delivery_days is null then raise exception 'Seller is not ready for checkout'; end if;
    if m.seller_class='dealer' and (m.rental_paid_until is null or m.rental_paid_until<=now()) then raise exception 'Dealer rental has expired'; end if;
    total := (l.price*100)::integer*p_quantity+m.shipping_fils;
    title_value:=l.title;
  elsif p_kind='charter' then
    select * into d from public.charter_departures where id=p_item for update;
    if not found or not d.is_active or d.starts_at<=now() or p_quantity>d.capacity then raise exception 'Departure is unavailable'; end if;
    -- Also reject overlapping departures for this boat, not just identical slot IDs.
    perform pg_advisory_xact_lock(hashtextextended(d.charter_id::text,1));
    if exists(select 1 from public.commerce_orders x join public.charter_departures other on other.id=x.departure_id where other.charter_id=d.charter_id and x.status not in ('cancelled','refunded') and tstzrange(other.starts_at,other.ends_at,'[)') && tstzrange(d.starts_at,d.ends_at,'[)')) then raise exception 'This boat is already booked'; end if;
    select * into m from public.commerce_merchants where user_id=d.merchant_id and enabled;
    if not found then raise exception 'Operator is not ready for checkout'; end if;
    select name into title_value from public.charters where id=d.charter_id;
    total:=d.price_fils;
  else raise exception 'Invalid order kind'; end if;
  rate := case when p_kind='charter' then 750 when m.seller_class='dealer' then 0 else 1000 end;
  if m.user_id=p_buyer then raise exception 'You cannot purchase your own listing'; end if;
  if m.stripe_account_id is null then raise exception 'Seller payments are unavailable'; end if;
  insert into public.commerce_orders(request_key,buyer_id,merchant_id,kind,listing_id,departure_id,title,image_url,quantity,total_fils,shipping_fils,seller_class,commission_bps,commission_fils,stripe_account_id,delivery_days)
    values(p_request,p_buyer,m.user_id,p_kind,case when p_kind='gear' then l.id end,case when p_kind='charter' then d.id end,title_value,case when p_kind='gear' then l.photos[1] end,p_quantity,total,case when p_kind='gear' then m.shipping_fils else 0 end,m.seller_class,rate,round((total-case when p_kind='gear' then m.shipping_fils else 0 end)::numeric*rate/10000)::integer,m.stripe_account_id,case when p_kind='gear' then m.delivery_days end) returning * into o;
  if p_kind='gear' then update public.listings set stock_quantity=stock_quantity-p_quantity where id=l.id; end if;
  insert into public.commerce_events(order_id,event_type,actor_id) values(o.id,'reserved',p_buyer);
  return o;
end; $$;
commit;
notify pgrst, 'reload schema';
