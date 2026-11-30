import type { Metadata } from 'next';
import Link from 'next/link';
import { fishSpecies } from '@/lib/species';
import PageHero from '@/components/PageHero';
import SpeciesSearchBar, { type SpeciesFilters } from './SearchBar';

export const metadata: Metadata = {
  title: 'UAE fish species guide',
  description: 'Explore fish species in UAE waters by common, Arabic, or scientific name. Discover habitats, conservation status, and species information.',
  alternates: { canonical: 'https://uaeangler.com/species' },
};
export default async function SpeciesPage({ searchParams }: { searchParams: Promise<SpeciesFilters> }) {
  const filters = await searchParams;
  return <div className="coastal-page !pt-0 min-h-screen pb-20"><PageHero eyebrow="A field guide for curious anglers" title="Know what’s below the surface." intro={`Discover ${fishSpecies.length} species found in UAE waters. Learn their names, understand their habitats, and get to know the marine life around you.`} photo={{ src: '/fish-species/commons/giant-trevally.jpg', alt: 'Giant trevally', caption: 'Giant trevally' }}><div className="flex flex-wrap gap-6 text-sm"><Link href="/research" className="coastal-text-link">Explore our research</Link><Link href="/regulations" className="coastal-text-link">Check fishing regulations</Link></div></PageHero><div className="coastal-wrap pt-10"><SpeciesSearchBar filters={filters} /></div></div>;
}
