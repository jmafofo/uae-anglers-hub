set lock_timeout = '5s';
begin;
-- Read from the ministry's poster "Minimum lengths of fish allowed to catch and market", Ministerial Decree 580 of 2015,
-- and the ministry's translation of Ministerial Decree 43 of 2019. Both supplied by the owner on 1 December 2026.
insert into public.fishing_regulations (title, regulation_type, description, species_slugs, species_names, ban_scope, min_size_cm, authority, legal_ref, source_url, applies_to_coast, applies_to_all_species, verified_on)
select v.name || ': at least ' || v.cm || ' cm', 'size_limit', null, v.slugs::text[], array[v.name], null, v.cm, 'MOCCAE', 'Ministerial Decree No. 580 of 2015',
  'https://u.ae/en/information-and-services/environment-and-energy/Nature-and-wildlife/regulating-fishing-practices', 'Both', false, date '2026-12-01'
from (values
 ('Sekal', 60, '{cobia}'), ('Hamour', 45, '{hammour}'), ('Farsh', 36, '{painted-sweetlips}'), ('Hamra', 35, '{malabar-blood-snapper}'),
 ('Senksar', 35, '{silver-grunt}'), ('Zeraidi', 33, '{golden-trevally}'), ('Gain', 30, '{gulf-parrotfish}'), ('Suman', 30, '{areolate-grouper,duskytail-grouper}'),
 ('Disco', 30, '{spinycheek-grouper}'), ('Sheri', 28, '{spangled-emperor}'), ('Shekhali', 28, '{pink-ear-emperor}'), ('Sooli', 28, '{smalltooth-emperor}'),
 ('Faskar', 27, '{black-seabream}'), ('Yanam', 26, '{sordid-rubberlip}'), ('Gabit', 25, '{silver-bream}'), ('Jash Naimi', 25, '{orange-spotted-trevally}'),
 ('Jash Sal', 25, '{longnose-trevally}'), ('Kofer', 24, '{long-finned-sea-bream}'), ('Safi', 24, '{white-spotted-rabbitfish}'), ('Yamah', 24, '{snubnose-emperor}'), ('Badha', 23, '{silver-biddy}')
) as v(name, cm, slugs)
where not exists (select 1 from public.fishing_regulations r where r.verified_on is not null and r.min_size_cm is not null and r.species_names = array[v.name]);
update public.fishing_regulations set
  description = 'Recreational vessels are barred from shark fishing all year. Nobody may fish for sawfish, hammerheads, whale sharks, manta and devil rays, guitarfish or wedgefish. Release any caught by accident.',
  legal_ref = 'Ministerial Decree No. 43 of 2019, Articles 2 and 6',
  source_url = 'https://www.moccae.gov.ae/assets/download/144a428e/3a4c74dd.pdf.aspx?view=true'
where title = 'Recreational boats may not fish for sharks' and verified_on is not null;
update public.fishing_regulations set description = 'Minimum lengths are set for 21 fish. Release anything shorter.'
where title = 'Minimum fish sizes apply' and verified_on is not null;
commit;
