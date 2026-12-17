import type { Metadata } from 'next';
import SpotsMapClient from './SpotsMapClient';
import { loadCommunitySpots } from '@/lib/community-spots';

export const revalidate = 600;

export const metadata: Metadata = {
  title: 'UAE Fishing Spots Map',
  description:
    'Every shore, boat and deep-sea fishing spot in the UAEAngler guide on one interactive map. Filter by emirate, access type and target species.',
  alternates: { canonical: 'https://uaeangler.com/spots/map' },
};

export default async function SpotsMapPage() {
  return <SpotsMapClient extra={await loadCommunitySpots()} />;
}
