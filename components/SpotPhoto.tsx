'use client';
import Image from 'next/image';
import { getSpotPhoto, getNearbyPhoto, type FishingSpot } from '@/lib/spots';
import { useT } from '@/components/I18nProvider';

/** The spot's own photograph, or a labelled one from close by. Never a picture of somewhere else passed off as the spot. */
export default function SpotPhoto({ spot, sizes, priority, className = '' }: { spot: FishingSpot; sizes: string; priority?: boolean; className?: string }) {
  const { t } = useT();
  const photo = getSpotPhoto(spot.slug), nearby = photo ? null : getNearbyPhoto(spot.slug);
  const src = photo ?? nearby?.src;
  // A spot an angler added shows the angler's own photo (re-encoded on upload, so no location data in it).
  // eslint-disable-next-line @next/next/no-img-element
  if (!src && spot.photoUrl) return <img src={spot.photoUrl} alt={spot.name} loading={priority ? 'eager' : 'lazy'} className={`absolute inset-0 h-full w-full object-cover ${className}`} />;
  if (!src) return <div className="absolute inset-0 flex items-center justify-center bg-[#e4eceb] px-6 text-center font-serif text-xl text-[#15313f]">{spot.emirate}</div>;
  return <>
    <Image src={src} alt={nearby ? nearby.place : spot.name} fill priority={priority} sizes={sizes} className={`object-cover ${className}`} />
    {nearby && <span className="absolute bottom-2 end-2 z-[1] rounded bg-white/90 px-2 py-0.5 text-[10px] text-slate-800">{t('spot.nearby_photo', { place: nearby.place })}</span>}
  </>;
}
