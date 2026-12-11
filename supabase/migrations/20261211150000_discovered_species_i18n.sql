-- Discovered species in every website language:
--   translations = { "<locale>": { "name": "...", "description": "..." } }
-- for ar, hi, ur, ml, bn, ta, tl, ru, zh, fa. English stays in name/description.
alter table public.discovered_species add column if not exists translations jsonb not null default '{}'::jsonb;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'discovered_species_translations_object') then
    alter table public.discovered_species add constraint discovered_species_translations_object
      check (jsonb_typeof(translations) = 'object');
  end if;
end $$;
