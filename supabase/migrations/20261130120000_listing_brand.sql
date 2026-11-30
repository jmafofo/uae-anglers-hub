-- Optional brand on marketplace listings, used by the shop's brand filter.
set lock_timeout = '5s';
begin;
alter table public.listings add column if not exists brand text;
alter table public.listings drop constraint if exists listings_brand_format;
-- Trimmed, 1-60 characters, and none of the characters PostgREST treats as filter syntax.
alter table public.listings add constraint listings_brand_format
  check (brand is null or (brand = btrim(brand) and char_length(brand) between 1 and 60 and brand !~ '[",()\\]'));
commit;
notify pgrst, 'reload schema';
