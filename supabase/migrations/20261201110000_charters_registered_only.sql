set lock_timeout = '5s';
-- Charters appear only after the site approves the operator. Members could insert rows directly,
-- which would have shown as registered operators. Reading is unchanged; the service role still writes.
drop policy if exists "Authenticated users can create charters" on public.charters;
revoke insert, update, delete on public.charters from anon, authenticated;
