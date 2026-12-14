-- Every message sent with the website's contact form is kept, so none is lost
-- if the email to info@ fails. Admins see them at /admin/issues.
-- Only the server (service role) reads or writes this table.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 3 and 180),
  subject text not null check (char_length(subject) <= 80),
  message text not null check (char_length(message) between 20 and 4000),
  ip_hash text,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);
create index if not exists contact_messages_ip_idx on public.contact_messages (ip_hash, created_at desc);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
