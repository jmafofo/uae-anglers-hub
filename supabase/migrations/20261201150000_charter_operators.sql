set lock_timeout = '5s';
begin;
-- Charter operators register, upload documents and wait for approval. Nothing is public until the site
-- approves the operator and then each boat. All writes go through the server.
create table if not exists public.charter_operators (
  user_id uuid primary key references public.profiles(id),
  business_name text not null check (length(business_name) between 2 and 100),
  contact_name text not null check (length(contact_name) between 2 and 100),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  trade_licence_no text not null check (length(trade_licence_no) between 3 and 60),
  status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'rejected', 'suspended')),
  review_note text, submitted_at timestamptz, reviewed_at timestamptz, reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create table if not exists public.charter_operator_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.charter_operators(user_id) on delete cascade,
  kind text not null check (kind in ('trade_licence', 'captain_licence', 'boat_registration', 'insurance')),
  path text not null, expires_on date not null, uploaded_at timestamptz not null default now(),
  unique (user_id, kind)
);
alter table public.charters
  add column if not exists operator_id uuid references public.charter_operators(user_id),
  add column if not exists status text not null default 'draft',
  add column if not exists review_note text,
  add column if not exists description text,
  add column if not exists meeting_point text,
  add column if not exists boat_length_ft integer,
  add column if not exists boat_year integer,
  add column if not exists deposit_percent integer not null default 25,
  add column if not exists instant_book boolean not null default false,
  add column if not exists notice_hours integer not null default 24;
do $$ begin
  alter table public.charters add constraint charters_portal_check check (
    status in ('draft', 'submitted', 'published', 'paused', 'rejected') and deposit_percent between 25 and 100
    and notice_hours between 0 and 168 and (status <> 'published' or operator_id is not null));
exception when duplicate_object then null; end $$;
create table if not exists public.charter_trips (
  id uuid primary key default gen_random_uuid(),
  charter_id uuid not null references public.charters(id) on delete cascade,
  name text not null check (length(name) between 3 and 80),
  hours numeric(4,1) not null check (hours between 1 and 72),
  start_time time not null,
  price_fils integer not null check (price_fils between 10000 and 10000000),
  max_guests integer not null check (max_guests between 1 and 50),
  included text not null default '' check (length(included) <= 500),
  is_active boolean not null default true, created_at timestamptz not null default now()
);
create index if not exists charter_trips_charter_ix on public.charter_trips (charter_id);
create table if not exists public.charter_blocks (
  id uuid primary key default gen_random_uuid(),
  charter_id uuid not null references public.charters(id) on delete cascade,
  starts_on date not null, ends_on date not null check (ends_on >= starts_on and ends_on <= starts_on + 366)
);
create index if not exists charter_blocks_charter_ix on public.charter_blocks (charter_id, ends_on);

alter table public.charter_operators enable row level security;
alter table public.charter_operator_documents enable row level security;
alter table public.charter_trips enable row level security;
alter table public.charter_blocks enable row level security;
revoke all on public.charter_operators, public.charter_operator_documents, public.charter_trips, public.charter_blocks from public, anon, authenticated;
grant select, insert, update, delete on public.charter_operators, public.charter_operator_documents, public.charter_trips, public.charter_blocks to service_role;
drop policy if exists "Charters viewable by all" on public.charters;
drop policy if exists "Published charters viewable by all" on public.charters;
create policy "Published charters viewable by all" on public.charters for select using (status = 'published');

-- A boat may be published only for an approved operator, and not once the operator is suspended.
create or replace function public.check_charter_publish() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.status = 'published' and not exists (select 1 from public.charter_operators o where o.user_id = new.operator_id and o.status = 'approved') then
    raise exception 'Operator is not approved';
  end if;
  return new;
end $$;
drop trigger if exists charter_publish_check on public.charters;
create trigger charter_publish_check before insert or update on public.charters for each row execute function public.check_charter_publish();

create or replace function public.review_charter_operator(p_user uuid, p_admin uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.charter_operators;
begin
  select * into o from public.charter_operators where user_id = p_user for update;
  if not found then raise exception 'Operator not found'; end if;
  if not ((p_status in ('approved', 'rejected') and o.status = 'submitted') or (p_status = 'suspended' and o.status = 'approved') or (p_status = 'approved' and o.status = 'suspended')) then
    raise exception 'That change is not possible from %', o.status;
  end if;
  if p_status = 'approved' and (select count(*) from public.charter_operator_documents d where d.user_id = p_user and d.expires_on >= (now() at time zone 'Asia/Dubai')::date) < 4 then
    raise exception 'All four documents must be uploaded and in date';
  end if;
  update public.charter_operators set status = p_status, review_note = nullif(p_note, ''), reviewed_at = now(), reviewed_by = p_admin where user_id = p_user;
  if p_status = 'suspended' then update public.charters set status = 'paused' where operator_id = p_user and status = 'published'; end if;
end $$;
revoke all on function public.review_charter_operator(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_charter_operator(uuid, uuid, text, text) to service_role;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('charter-documents', 'charter-documents', false, 4000000, array['application/pdf', 'image/jpeg', 'image/png']),
  ('charter-photos', 'charter-photos', true, 4000000, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
commit;
notify pgrst, 'reload schema';
