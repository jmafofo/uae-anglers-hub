'use client';

import Link from 'next/link';
import { MapPin, MessagesSquare, Trophy, Waves } from 'lucide-react';
import Image from 'next/image';
import PageHero from '@/components/PageHero';
import SpotPhoto from '@/components/SpotPhoto';
import { fishingSpots } from '@/lib/spots';
import OnlineNow from '@/components/OnlineNow';
import { GlassCard, SectionHeader } from '@/components/ui';

const FEATURED = [
  {
    slug: 'todays-conditions',
    name: "Today's Conditions",
    tagline: 'Live water, wind, and bite reports from across the UAE.',
    icon: Waves,
  },
  {
    slug: 'catch-and-brag',
    name: 'Catch & Brag',
    tagline: "Show off today's catch — photos, stories, close calls.",
    icon: Trophy,
  },
] as const;

const EMIRATE_LOUNGES = [
  { slug: 'abu-dhabi', name: 'Abu Dhabi', tagline: 'From Hameem to the Corniche.', photo: '/spot-photos/mina-zayed.jpg', place: 'Mina Zayed' },
  { slug: 'dubai', name: 'Dubai', tagline: 'Creek, marina, and coastline chat.', photo: '/spot-photos/commons/dubai-marina.jpg', place: 'Dubai Marina' },
  { slug: 'sharjah', name: 'Sharjah', tagline: 'Lagoons, ports, and the Kalba run.', photo: '/spot-photos/commons/khor-kalba.jpg', place: 'Khor Kalba' },
  { slug: 'ajman', name: 'Ajman', tagline: 'Marina, corniche, and Al Zorah.', photo: '/spot-photos/al-zorah-nature-reserve.jpg', place: 'Al Zorah' },
  { slug: 'umm-al-quwain', name: 'Umm Al Quwain', tagline: 'Laid-back lagoons and mangroves.' },
  { slug: 'ras-al-khaimah', name: 'Ras Al Khaimah', tagline: 'Al Rams to offshore charters.' },
  { slug: 'fujairah', name: 'Fujairah', tagline: 'Gulf of Oman currents and big game.', photo: '/spot-photos/commons/dibba.jpg', place: 'Dibba' },
] as const;

export default function LoungesClient() {
  return (
    <div className="min-h-screen bg-[#f7f9fa] text-[#182e3c]">
      <PageHero
        film
        eyebrow="Community"
        title={<>The loudest water <em className="not-italic text-[#367b70]">in the UAE</em></>}
        intro="Nine live lounges: one for every emirate, plus today’s conditions and catch & brag. Ask what’s biting before you load the car."
      />

      <div className="mx-auto max-w-6xl px-6 py-14">
        <OnlineNow className="mb-12" />
        <SectionHeader eyebrow="Always on" title="Featured lounges" />
        <div className="grid gap-5 sm:grid-cols-2">
          {FEATURED.map((lounge) => (
            <Link key={lounge.slug} href={`/lounges/${lounge.slug}`} className="group">
              <GlassCard interactive className="flex h-full items-start gap-4 p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e7f2ee] text-[#23675e] transition-colors group-hover:bg-[#23675e] group-hover:text-white">
                  <lounge.icon size={22} />
                </div>
                <div>
                  <h3 className="font-serif text-2xl tracking-[-0.02em] text-[#18333f]">
                    {lounge.name}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#5b6b77]">{lounge.tagline}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#23675e]">
                    <MessagesSquare size={14} />
                    Join the conversation
                  </span>
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>

        <div className="mt-14">
          <SectionHeader eyebrow="Local talk" title="Emirate lounges" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EMIRATE_LOUNGES.map((lounge) => (
              <Link key={lounge.slug} href={`/lounges/${lounge.slug}`} className="group">
                <GlassCard interactive className="h-full overflow-hidden">
                  <div className="relative h-32 bg-slate-200">
                    {'photo' in lounge
                      ? <><Image src={lounge.photo} alt={lounge.place} fill sizes="(max-width:640px) 100vw, 380px" className="object-cover" /><span className="absolute bottom-2 right-2 rounded bg-white/90 px-2 py-0.5 text-[10px] text-slate-800">{lounge.place}</span></>
                      : <SpotPhoto spot={fishingSpots.find(x => x.emirate === lounge.name && x.slug !== 'rak-offshore')!} sizes="380px" />}
                  </div>
                  <div className="p-5">
                  <div className="flex items-center gap-2.5">
                    <MapPin size={16} className="text-[#23675e]" />
                    <h3 className="font-serif text-xl tracking-[-0.02em] text-[#18333f]">
                      {lounge.name}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-sm text-[#5b6b77]">{lounge.tagline}</p>
                  </div>
                </GlassCard>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
