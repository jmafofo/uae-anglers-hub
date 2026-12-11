'use client';
import { rich } from '@/lib/i18n/rich';
import { useT } from '@/components/I18nProvider';

import Link from 'next/link';
import { MapPin, MessagesSquare, Trophy, Waves } from 'lucide-react';
import Image from 'next/image';
import PageHero from '@/components/PageHero';
import OnlineNow from '@/components/OnlineNow';
import { GlassCard, SectionHeader } from '@/components/ui';

const FEATURED = [
  {
    slug: 'todays-conditions',
    name: 'lounge.todays_conditions',
    tagline: 'lounge.todays_conditions_tag',
    icon: Waves,
  },
  {
    slug: 'catch-and-brag',
    name: 'lounge.catch_brag',
    tagline: 'lounge.catch_brag_tag',
    icon: Trophy,
  },
] as const;

const EMIRATE_LOUNGES = [
  { slug: 'abu-dhabi', name: 'Abu Dhabi', tagline: 'lounge.tag_abu_dhabi', photo: '/spot-photos/mina-zayed.jpg', place: 'Mina Zayed' },
  { slug: 'dubai', name: 'Dubai', tagline: 'lounge.tag_dubai', photo: '/spot-photos/commons/dubai-marina.jpg', place: 'Dubai Marina' },
  { slug: 'sharjah', name: 'Sharjah', tagline: 'lounge.tag_sharjah', photo: '/spot-photos/commons/sharjah-corniche.jpg', place: 'Sharjah Corniche' },
  { slug: 'ajman', name: 'Ajman', tagline: 'lounge.tag_ajman', photo: '/spot-photos/al-zorah-nature-reserve.jpg', place: 'Al Zorah' },
  { slug: 'umm-al-quwain', name: 'Umm Al Quwain', tagline: 'lounge.tag_umm_al_quwain', photo: '/spot-photos/commons/uaq-lagoons.jpg', place: 'Umm Al Quwain mangroves' },
  { slug: 'ras-al-khaimah', name: 'Ras Al Khaimah', tagline: 'lounge.tag_ras_al_khaimah', photo: '/spot-photos/commons/al-marjan-island.jpg', place: 'Al Marjan Island' },
  { slug: 'fujairah', name: 'Fujairah', tagline: 'lounge.tag_fujairah', photo: '/spot-photos/commons/dibba.jpg', place: 'Dibba' },
] as const;

export default function LoungesClient() {
  const { t, dir } = useT();
  return (
    <div dir={dir} className="min-h-screen bg-[#f7f9fa] text-[#182e3c]">
      <PageHero
        film
        eyebrow={t('community.title')}
        title={rich(t('lounge.hero_title'), { em: c => <em className="not-italic text-[#367b70]">{c}</em> })}
        intro={t('lounge.hero_intro')}
      />

      <div className="mx-auto max-w-6xl px-6 py-14">
        <OnlineNow className="mb-12" />
        <SectionHeader eyebrow={t('lounge.always_on')} title={t('lounge.featured')} />
        <div className="grid gap-5 sm:grid-cols-2">
          {FEATURED.map((lounge) => (
            <Link key={lounge.slug} href={`/lounges/${lounge.slug}`} className="group">
              <GlassCard interactive className="flex h-full items-start gap-4 p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e7f2ee] text-[#23675e] transition-colors group-hover:bg-[#23675e] group-hover:text-white">
                  <lounge.icon size={22} />
                </div>
                <div>
                  <h3 className="font-serif text-2xl tracking-[-0.02em] text-[#18333f]">
                    {t(lounge.name)}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#5b6b77]">{t(lounge.tagline)}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#23675e]">
                    <MessagesSquare size={14} />
                    {t('lounge.join')}
                  </span>
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>

        <div className="mt-14">
          <SectionHeader eyebrow={t('lounge.local_talk')} title={t('lounge.emirate_lounges')} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EMIRATE_LOUNGES.map((lounge) => (
              <Link key={lounge.slug} href={`/lounges/${lounge.slug}`} className="group">
                <GlassCard interactive className="h-full overflow-hidden">
                  <div className="relative h-32 bg-slate-200">
                    <Image src={lounge.photo} alt={lounge.place} fill sizes="(max-width:640px) 100vw, 380px" className="object-cover" /><span className="absolute bottom-2 end-2 rounded bg-white/90 px-2 py-0.5 text-[10px] text-slate-800">{lounge.place}</span>
                  </div>
                  <div className="p-5">
                  <div className="flex items-center gap-2.5">
                    <MapPin size={16} className="text-[#23675e]" />
                    <h3 className="font-serif text-xl tracking-[-0.02em] text-[#18333f]">
                      {lounge.name}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-sm text-[#5b6b77]">{t(lounge.tagline)}</p>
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
