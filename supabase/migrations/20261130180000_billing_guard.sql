-- Billing and privilege fields can only be changed by the server, never by a signed-in
-- user through the public API (row policies alone did not cover most of them).
set lock_timeout = '5s';
begin;
-- SECURITY INVOKER on purpose: current_user is 'authenticated' for API calls, and the
-- owner inside the platform's own SECURITY DEFINER triggers, which stay allowed.
create or replace function public.guard_server_only_columns() returns trigger
language plpgsql security invoker set search_path = public, pg_temp as $$
declare col text; was jsonb; new_row jsonb := to_jsonb(new);
begin
  if current_user not in ('anon','authenticated') then return new; end if;
  if tg_op = 'UPDATE' then was := to_jsonb(old); end if;
  foreach col in array tg_argv loop
    if tg_op = 'UPDATE' and (new_row->col) is distinct from (was->col) then
      raise exception 'This field cannot be changed directly: %', col using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and coalesce(new_row->col, 'null'::jsonb) not in ('null','false') then
      raise exception 'This field cannot be set directly: %', col using errcode = '42501';
    end if;
  end loop;
  return new;
end; $$;
drop trigger if exists aa_guard_billing on public.profiles;
create trigger aa_guard_billing before update on public.profiles for each row execute function
  public.guard_server_only_columns('is_admin','is_creator','verified_retailer','subscription_tier','subscription_status','stripe_customer_id','listing_slots_included','listing_slots_extra','listing_slots_used','ocean_sentinel_premium','ocean_sentinel_premium_until');
drop trigger if exists aa_guard_boost on public.listings;
create trigger aa_guard_boost before insert or update on public.listings for each row execute function
  public.guard_server_only_columns('is_boosted','boosted_until');
commit;
