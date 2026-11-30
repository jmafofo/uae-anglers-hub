/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import { getSpotPhoto, isConfirmed, satelliteImage, type FishingSpot } from '@/lib/spots';

/** The spot's own photograph, or a satellite view of its exact coordinates. Never a stock picture of somewhere else. */
export default function SpotPhoto({ spot, sizes, priority, className = '' }: { spot: FishingSpot; sizes: string; priority?: boolean; className?: string }) {
  const photo = getSpotPhoto(spot.slug);
  if (photo) return <Image src={photo} alt={spot.name} fill priority={priority} sizes={sizes} className={`object-cover ${className}`} />;
  if (!isConfirmed(spot.slug)) return <div className="absolute inset-0 flex items-center justify-center bg-[#e4eceb] px-6 text-center font-serif text-xl text-[#15313f]">{spot.emirate}</div>;
  return <>
    <img src={satelliteImage(spot)} alt={`Satellite view of ${spot.name}`} loading={priority ? 'eager' : 'lazy'} className={`absolute inset-0 h-full w-full object-cover ${className}`} />
    <span className="absolute bottom-2 right-2 z-[1] rounded bg-white/90 px-2 py-0.5 text-[10px] text-slate-800">Satellite view · Esri, Maxar</span>
  </>;
}
