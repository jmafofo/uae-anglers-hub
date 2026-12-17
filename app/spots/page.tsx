import { localizeSpot } from '@/lib/i18n/content';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Search, SlidersHorizontal, MapPin, ChevronDown, Plus } from 'lucide-react';
import { emirates } from '@/lib/spots';
import { allGuideSpots } from '@/lib/community-spots';
import { filterSpots } from '@/lib/discovery';
import PageHero from '@/components/PageHero';
import SpotGrid from './SpotGrid';
import { getT } from '@/lib/i18n/server';
import { localizedMetadata } from '@/lib/seo-locale';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  const m = await localizedMetadata('/spots', t('seo.spots_title'), t('seo.spots_desc'));
  return { title: m.title, description: m.description, alternates: m.alternates };
}

type Filters = { q?: string; emirate?: string; access?: string; sort?: string };
export default async function SpotsPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q : '';
  const emirate = typeof params.emirate === 'string' ? params.emirate : '';
  const access = typeof params.access === 'string' ? params.access : '';
  const sort = params.sort === 'name' ? 'name' : '';
  const fishingSpots = await allGuideSpots();
  const filtered = filterSpots(fishingSpots, { q, emirate, access });
  if (sort === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name));
  const hasFilters = Boolean(q || emirate || access || sort);
  const { t, dir, locale } = await getT();
  const ACCESS = [['Shore', 'spots.access_shore'], ['Boat', 'spots.access_boat'], ['Kayak', 'spots.access_kayak'], ['Marina', 'spots.access_marina'], ['Mangrove', 'spots.access_mangrove'], ['Deep Sea', 'spots.access_deep_sea'], ['Freshwater', 'spots.access_freshwater']] as const;
  const summary = emirate
    ? (q ? t(filtered.length === 1 ? 'spots.count_in_matching_one' : 'spots.count_in_matching_many', { n: filtered.length, emirate, q }) : t(filtered.length === 1 ? 'spots.count_in_one' : 'spots.count_in_many', { n: filtered.length, emirate }))
    : (q ? t(filtered.length === 1 ? 'spots.count_matching_one' : 'spots.count_matching_many', { n: filtered.length, q }) : t(filtered.length === 1 ? 'spots.count_explore_one' : 'spots.count_explore_many', { n: filtered.length }));
  return <div dir={dir} className="coastal-page !pt-0 min-h-screen pb-20">
    <PageHero wide eyebrow={t('spots.eyebrow')} title={t('spots.title')} intro={t('spots.intro', { n: fishingSpots.length })} photo={{ src: '/strips/marina-mall-island.jpg', alt: t('spots.photo_alt'), caption: t('spots.photo_caption') }}><div className="flex flex-wrap gap-3"><Link href="/spots/map" className="coastal-button"><MapPin size={16} />{t('spots.open_map')}</Link><Link href="/spots/suggest" className="coastal-button secondary"><Plus size={16} />{t('spots.suggest')}</Link></div></PageHero>
    <div className="coastal-wrap pt-10">
      <form action="/spots" className="rounded-2xl border border-slate-200 bg-white p-6" key={JSON.stringify(params)}>
        <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-slate-800"><SlidersHorizontal size={17} />{t('spots.filters_title')}</div>
        <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <label><span className="coastal-label mb-2">{t('spots.label_query')}</span><span className="relative block"><Search size={17} className="absolute start-3 top-4 text-slate-400" /><input name="q" type="search" defaultValue={q} placeholder={t('spots.query_placeholder')} className="coastal-input ps-10" /></span></label>
          <label><span className="coastal-label mb-2">{t('spots.label_emirate')}</span><span className="relative block"><select name="emirate" defaultValue={emirate} className="coastal-input appearance-none pe-8"><option value="">{t('spots.all_emirates')}</option>{emirates.map(em => <option key={em}>{em}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute end-3 top-4" /></span></label>
          <label><span className="coastal-label mb-2">{t('spots.label_access')}</span><span className="relative block"><select name="access" defaultValue={access} className="coastal-input appearance-none pe-8"><option value="">{t('spots.any_access')}</option>{ACCESS.map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute end-3 top-4" /></span></label>
          <label><span className="coastal-label mb-2">{t('spots.label_sort')}</span><span className="relative block"><select name="sort" defaultValue={sort} className="coastal-input appearance-none pe-8"><option value="">{t('spots.sort_directory')}</option><option value="name">{t('spots.sort_name')}</option></select><ChevronDown size={15} className="pointer-events-none absolute end-3 top-4" /></span></label>
          <button type="submit" className="coastal-button">{t('spots.find')}</button>
        </div>
      </form>
      <div className="my-7 flex flex-wrap items-center justify-between gap-4"><p className="text-sm text-slate-600">{summary}</p>{hasFilters && <Link href="/spots" className="coastal-text-link">{t('spots.clear_filters')}</Link>}</div>
      {filtered.length ? <SpotGrid spots={await Promise.all(filtered.map(x => localizeSpot(x, locale)))} /> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center"><Search className="mx-auto mb-5 text-teal-800" size={30} /><h2 className="text-xl font-semibold text-slate-900">{t('spots.empty_title')}</h2><p className="mt-3 text-slate-600">{t('spots.empty_text')}</p><Link href="/spots" className="coastal-button mt-6">{t('spots.explore_all')}</Link></div>}
      <p className="mt-10 border-t border-slate-200 pt-6 text-sm leading-relaxed text-slate-500">{t('spots.restrictions_note')} <Link href="/regulations" className="underline underline-offset-4 text-teal-800">{t('spots.check_regulations')}</Link> {t('spots.restrictions_after')}</p>
    </div>
  </div>;
}
