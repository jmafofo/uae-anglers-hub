'use client';

import Link from 'next/link';
import { MapPin, Clock } from 'lucide-react';
import type { FishingSpot } from '@/lib/spots';
import SpotPhoto from './SpotPhoto';
import { useT } from '@/components/I18nProvider';
import { accessLabel } from '@/lib/i18n/access';

export default function SpotCard({ spot, km }: { spot: FishingSpot; km?: number }) {
  const { t, dir } = useT();
  return <Link href={`/spots/${spot.slug}`} dir={dir} className="coastal-card group">
    <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
      <SpotPhoto spot={spot} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="transition-transform duration-700 group-hover:scale-[1.03]" />
      <span className="absolute start-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800">{accessLabel(t, spot.accessType)}</span>
    </div>
    <div className="p-6">
      <p className="flex items-center gap-1.5 text-sm text-teal-800"><MapPin size={14} />{spot.emirate}{km != null && <span className="text-slate-600"> · {t('spotcard.km_away', { km: km < 10 ? km.toFixed(1) : Math.round(km) })}</span>}</p>
      <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 group-hover:text-teal-800">{spot.name}</h3>
      <p className="mt-4 text-sm leading-relaxed text-slate-700">{spot.species.slice(0, 3).join(' · ')}</p>
      <p className="mt-5 flex items-start gap-2 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-500"><Clock size={16} className="mt-0.5 shrink-0" />{spot.bestTime}</p>
    </div>
  </Link>;
}
