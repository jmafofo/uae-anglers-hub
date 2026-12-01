import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { getSupabase } from '@/lib/supabase';
import { groupRules, type FishingRule } from '@/lib/fishing-rules';
import { publicMetadata } from '@/lib/seo';
import { uaeDate } from '@/lib/weekly-update';

export const revalidate = 3600;
export const metadata = publicMetadata('/regulations', 'UAE Fishing Rules', 'The main fishing rules for recreational anglers in the UAE, each linked to its source.');
const GOV = 'https://u.ae/en/information-and-services/environment-and-energy/Nature-and-wildlife/regulating-fishing-practices';

export default async function RegulationsPage() {
  // Thrown, not swallowed: the last good page stays up rather than an empty one.
  const { data, error } = await getSupabase().from('fishing_regulations')
    .select('id,title,description,authority,emirate,legal_ref,source_url,effective_until,min_size_cm,species_names,species_slugs')
    .eq('is_active', true).not('verified_on', 'is', null);
  if (error) throw new Error(error.message);
  const all = data as FishingRule[];
  const sizes = all.filter(r => r.min_size_cm).sort((a, b) => b.min_size_cm! - a.min_size_cm! || a.title.localeCompare(b.title));
  const groups = groupRules(all.filter(r => !r.min_size_cm), uaeDate(new Date()));
  const name = (r: FishingRule) => { const t = r.emirate ? r.title.replace(`${r.emirate}: `, '') : r.title; return t[0].toUpperCase() + t.slice(1); };
  return <main className="min-h-screen bg-white pb-16">
    <PageHero eyebrow="Fishing rules" title="Know before you fish" intro="The main rules for recreational anglers, checked on 1 December 2026. Each one links to its source." photo={{ src: '/strips/khor-kalba.jpg', alt: 'Mangroves at Khor Kalba', caption: 'Khor Kalba, Sharjah' }}>
      <p className="max-w-2xl text-slate-700">This is a short guide, not legal advice, and UAEAngler is not a government body. Rules change: <a href={GOV} className="font-medium text-teal-800 underline">check the official list</a> before you go.</p>
    </PageHero>
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {groups.map(([place, rules]) => <section key={place} className="mt-12">
        <h2 className="font-serif text-3xl text-[#15313f]">{place}</h2>
        <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{rules.sort((a, b) => Number(/licence/.test(b.title)) - Number(/licence/.test(a.title)) || a.title.localeCompare(b.title)).map(r => <li key={r.id} className="py-5 sm:grid sm:grid-cols-[18rem_1fr] sm:gap-8">
          <h3 className="font-semibold text-[#15313f]">{name(r)}</h3>
          <div className="mt-1 text-slate-700 sm:mt-0"><p>{r.description}</p><p className="mt-2 text-sm text-slate-600">{[r.authority, r.legal_ref].filter(Boolean).join(' · ')}{r.source_url && <> · <a href={r.source_url} className="text-teal-800 underline">Source<span className="sr-only"> for {r.title}</span></a></>}</p>{r.title === 'Minimum fish sizes apply' && sizes.length > 0 && <details className="mt-3"><summary className="cursor-pointer font-medium text-teal-800">See all {sizes.length} sizes</summary><ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1 sm:grid-cols-3">{sizes.map(s => <li key={s.id} className="flex justify-between gap-3 border-b border-slate-100 py-1"><Link href={`/species/${s.species_slugs![0]}`} className="text-teal-800 underline">{s.species_names![0]}</Link><span>{s.min_size_cm} cm</span></li>)}</ul></details>}</div>
        </li>)}</ul>
      </section>)}
      <p className="mt-8 text-sm text-slate-600">Other emirates have their own rules. Ask the local authority where you plan to fish.</p>
    </div>
  </main>;
}
