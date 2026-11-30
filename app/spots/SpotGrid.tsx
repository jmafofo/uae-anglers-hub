'use client';

import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { isConfirmed, type FishingSpot } from '@/lib/spots';
import SpotCard from '@/components/SpotCard';
import { kmBetween } from '@/lib/discovery';

/** The visitor's position stays in the browser: it only re-orders the list. */
export default function SpotGrid({ spots }: { spots: FishingSpot[] }) {
  const [here, setHere] = useState<{ latitude: number; longitude: number } | null>(null);
  const [note, setNote] = useState('');
  function locate() {
    if (!navigator.geolocation) { setNote('Your browser can’t share a location.'); return; }
    setNote('Finding you…');
    navigator.geolocation.getCurrentPosition(
      p => { setHere({ latitude: p.coords.latitude, longitude: p.coords.longitude }); setNote(''); },
      () => setNote('Location is off. Allow it in your browser to sort by distance.'),
      { timeout: 10000, maximumAge: 300000 },
    );
  }
  const list = here ? spots.map(spot => ({ spot, km: isConfirmed(spot.slug) ? kmBetween(here, spot) : undefined })).sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity)) : spots.map(spot => ({ spot, km: undefined }));
  return <>
    <div className="mb-6 flex flex-wrap items-center gap-4">
      <button type="button" onClick={here ? () => setHere(null) : locate} aria-pressed={Boolean(here)} className="coastal-chip gap-2"><LocateFixed size={16} />{here ? 'Sorted by distance' : 'Nearest to me'}</button>
      <p role="status" className="text-sm text-slate-600">{note}</p>
    </div>
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.map(({ spot, km }) => <SpotCard key={spot.id} spot={spot} km={km} />)}</div>
  </>;
}
