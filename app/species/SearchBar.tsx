import Link from 'next/link';
import Image from 'next/image';
import { Search, ChevronDown, TriangleAlert } from 'lucide-react';
import { fishSpecies, habitatCategories, conservationStatuses } from '@/lib/species';
import { matchesSpecies } from '@/lib/discovery';
import speciesPhotos from '@/lib/species-images';
import { getT } from '@/lib/i18n/server';
import { vocab, type VocabGroup } from '@/lib/i18n/vocab';

export type SpeciesFilters = { q?: string; habitat?: string; edibility?: string; status?: string };
export default async function SpeciesSearchBar({ filters }: { filters: SpeciesFilters }) {
  const { t } = await getT();
  const q = typeof filters.q === 'string' ? filters.q : '';
  const habitat = typeof filters.habitat === 'string' ? filters.habitat : '';
  const edibility = typeof filters.edibility === 'string' ? filters.edibility : '';
  const status = typeof filters.status === 'string' ? filters.status : '';
  const filtered = fishSpecies.filter(s => matchesSpecies(s, q) && (!habitat || s.habitatCategory === habitat) && (!edibility || s.edibility === edibility) && (!status || s.conservationStatus === status));
  const hasFilters = Boolean(q || habitat || edibility || status);
  return <div>
    <form action="/species" className="rounded-2xl border border-slate-200 bg-white p-6" key={JSON.stringify(filters)}>
      <label className="block"><span className="coastal-label mb-2">{t('species.find')}</span><span className="relative block"><Search size={19} className="absolute start-4 top-4 text-teal-800" /><input type="search" name="q" defaultValue={q} placeholder={t('species.search_placeholder')} className="coastal-input ps-12" /></span></label>
      <div className="mt-4 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        {[
          { name: 'habitat', label: t('species.habitat'), group: 'habitat' as VocabGroup, value: habitat, options: habitatCategories },
          { name: 'edibility', label: t('species.edibility'), group: 'edibility' as VocabGroup, value: edibility, options: ['Excellent', 'Good', 'Fair', 'Avoid', 'Not Edible', 'Not verified'] },
          { name: 'status', label: t('species.status'), group: 'status' as VocabGroup, value: status, options: conservationStatuses },
        ].map(field => <label key={field.name}><span className="coastal-label mb-2">{field.label}</span><span className="relative block"><select className="coastal-input appearance-none pe-9" name={field.name} defaultValue={field.value}><option value="">{t('species.all')}</option>{field.options.map(option => <option key={option} value={option}>{vocab(t, field.group, option)}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute end-3 top-4" /></span></label>)}
        <button className="coastal-button" type="submit">{t('species.search_button')}</button>
      </div>
    </form>
    <div className="my-7 flex items-center justify-between gap-4"><p className="text-sm text-slate-600">{q ? t('species.count_matching', { n: filtered.length, q }) : t('species.count_discover', { n: filtered.length })}</p>{hasFilters && <Link href="/species" className="coastal-text-link">{t('species.clear_filters')}</Link>}</div>
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(species => {
      const photo = (speciesPhotos as Record<string, string[]>)[species.slug]?.[0];
      return <Link key={species.slug} href={`/species/${species.slug}`} className="coastal-card group">
        <div className="relative aspect-[4/3] overflow-hidden bg-white">{photo ? <Image src={photo} alt={species.name} fill sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw" className="object-contain transition-transform duration-700 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center bg-slate-50 px-8 text-center font-serif text-xl italic text-slate-600">{species.scientificName}</div>}<span className="absolute start-4 top-4 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-800">{vocab(t, 'habitat', species.habitatCategory)}</span></div>
        <div className="flex flex-1 flex-col p-6"><p className="text-xs uppercase tracking-wider text-teal-800">{species.family}</p><h2 className="mt-2 text-xl font-semibold text-slate-900 group-hover:text-teal-800">{species.name}</h2><p className="mt-1 text-sm italic text-slate-500">{species.scientificName}</p><p className="mt-2 text-sm text-slate-500" dir="auto">{species.localName || t('species.local_name_pending')}</p>{!!species.aliases?.length && <p className="mt-2 text-xs text-slate-500">{t('species.also_known_as', { names: species.aliases.slice(0, 4).join(' · ') })}</p>}{species.dangerLevel !== 'none' && <p className="mt-4 flex items-center gap-2 text-sm font-medium text-amber-800"><TriangleAlert size={16} />{vocab(t, 'danger', species.dangerLevel)}</p>}<div className="mt-auto flex flex-wrap gap-2 pt-5"><span className={`rounded-full px-3 py-1 text-xs font-medium ${['Avoid', 'Not Edible', 'Not verified'].includes(species.edibility) ? 'bg-amber-50 text-amber-800' : 'bg-teal-50 text-teal-800'}`}>{species.edibility === 'Not Edible' ? t('species.not_edible') : t('species.edibility_badge', { value: vocab(t, 'edibility', species.edibility) })}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{vocab(t, 'status', species.conservationStatus)}{species.conservationScope?.startsWith('UAE') ? ` · ${t('species.scope_uae')}` : species.conservationScope?.startsWith('Global') ? ` · ${t('species.scope_global')}` : ''}</span></div></div>
      </Link>;
    })}</div>
    {!filtered.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center"><h2 className="mt-4 text-xl font-semibold">{t('species.empty_title')}</h2><p className="mt-3 text-slate-600">{t('species.empty_text')}</p><Link href="/species" className="coastal-button mt-6">{t('species.explore_all')}</Link></div>}
  </div>;
}
