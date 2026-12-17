-- Ocean Sentinel AI usage ledger (2026-12-17).
-- One row per AI call (fish ID, water check, assistant turn) with the tokens
-- and an estimated cost. It counts each angler's free allowance and shows
-- what the AI really costs per feature. Only the service role writes.
create table if not exists public.ai_usage (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  feature             text not null check (feature in ('identify', 'pollution', 'assistant')),
  ok                  boolean not null default true,
  model               text,
  input_tokens        int,
  output_tokens       int,
  cache_read_tokens   int,
  cache_write_tokens  int,
  cost_usd            numeric(10, 6),
  created_at          timestamptz not null default now()
);

create index if not exists ai_usage_user_feature_ix on public.ai_usage (user_id, feature, created_at desc);
create index if not exists ai_usage_created_ix on public.ai_usage (created_at desc);

alter table public.ai_usage enable row level security;

drop policy if exists "Users read own ai usage" on public.ai_usage;
create policy "Users read own ai usage" on public.ai_usage
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Service role manages ai usage" on public.ai_usage;
create policy "Service role manages ai usage" on public.ai_usage
  for all to service_role using (true) with check (true);
