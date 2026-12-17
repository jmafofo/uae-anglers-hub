import type { Metadata } from 'next';
import Link from 'next/link';
import { fishSpecies } from '@/lib/species';
import PageHero from '@/components/PageHero';
import SpeciesSearchBar, { type SpeciesFilters } from './SearchBar';
import { getT } from '@/lib/i18n/server';
import { localizedMetadata } from '@/lib/seo-locale';
import { loadDiscoveredSpecies } from '@/lib/field-data-db';
import { DiscoveredSection } from '@/components/DiscoveredSpecies';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  const m = await localizedMetadata('/species', t('seo.species_index_title'), t('seo.species_index_desc'));
  return { title: m.title, description: m.description, alternates: m.alternates };
}
export default async function SpeciesPage({ searchParams }: { searchParams: Promise<SpeciesFilters> }) {
  const filters = await searchParams;
  const { t, dir, locale } = await getT();
  const discovered = await loadDiscoveredSpecies();
  return <div dir={dir} className="coastal-page !pt-0 min-h-screen pb-20"><PageHero wide eyebrow={t('species.hero_eyebrow')} title={t('species.hero_title')} intro={t('species.hero_intro', { n: fishSpecies.length })} film><div className="flex flex-wrap gap-6 text-sm"><Link href="/research" className="coastal-text-link">{t('species.explore_research')}</Link><Link href="/regulations" className="coastal-text-link">{t('species.check_regulations')}</Link></div></PageHero><div className="coastal-wrap pt-10"><DiscoveredSection items={discovered} t={t} locale={locale} /><SpeciesSearchBar filters={filters} /></div></div>;
}
