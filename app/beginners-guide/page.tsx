import type { Metadata } from 'next';
import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { getT } from '@/lib/i18n/server';
import { fishingSpots } from '@/lib/spots';
import { rich } from '@/lib/i18n/rich';

export const metadata: Metadata = {
  title: "Beginner's Guide to Fishing in the UAE",
  description:
    'New to fishing in the UAE? Learn how to get a fishing licence, understand key regulations, pick the right tackle, find beginner-friendly spots, and fish safely and ethically.',
  alternates: {
    canonical: 'https://uaeangler.com/beginners-guide',
  },
};

const beginnerSpots = [
  { name: 'Al Mamzah Beach', slug: 'al-mamzah-beach', key: 'mamzah' },
  { name: 'Jumeirah Beach', slug: 'jumeirah-beach', key: 'jumeirah' },
  { name: 'Mina Al Arab Lagoon', slug: 'mina-al-arab-lagoon', key: 'mina_al_arab' },
  { name: 'Al Zorah Nature Reserve', slug: 'al-zorah-nature-reserve', key: 'al_zorah' },
  { name: 'Sharjah Corniche', slug: 'sharjah-corniche', key: 'sharjah_corniche' },
  { name: 'Al Khan Lagoon', slug: 'al-khan-lagoon', key: 'al_khan' },
];
// Only spots that still have a page (hidden spots are left out).
const shownSpots = beginnerSpots.filter(s => fishingSpots.some(f => f.slug === s.slug));
const TACKLE = ['shore', 'boat', 'hooks', 'lures'];

const linkClass = 'text-teal-800 hover:text-teal-800 transition-colors';

export default async function BeginnersGuidePage() {
  const { t, dir } = await getT();
  const tags = {
    b: (c: string) => <strong className="text-[#15313f]">{c}</strong>,
    rules: (c: string) => <Link href="/regulations" className="text-teal-800 underline">{c}</Link>,
    regulations: (c: string) => <Link href="/regulations" className={linkClass}>{c}</Link>,
    species: (c: string) => <Link href="/species" className={linkClass}>{c}</Link>,
    spots: (c: string) => <Link href="/spots" className={linkClass}>{c}</Link>,
    log: (c: string) => <Link href="/log-catch" className={linkClass}>{c}</Link>,
  };
  const P = ({ k, top }: { k: string; top?: boolean }) => <p className={`text-slate-700 leading-relaxed${top ? ' mt-4' : ''}`}>{rich(t(k), tags)}</p>;
  const H = ({ k }: { k: string }) => <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t(k)}</h2>;
  return (
    <div dir={dir} className="min-h-screen bg-[#f5f8f7] text-[#15313f]">
      <PageHero eyebrow={t('guide.eyebrow')} title={t('guide.title')} intro={t('guide.intro')} photo={{ src: '/strips/al-marjan-island.jpg', alt: t('guide.photo_alt'), caption: t('guide.photo_caption') }} />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">

        <div className="prose prose-gray max-w-none">
          <P k="guide.lead" />

          <H k="guide.licence_title" />
          <P k="guide.licence_1" />
          <P k="guide.licence_2" top />

          <H k="guide.seasons_title" />
          <P k="guide.seasons_1" />
          <P k="guide.seasons_2" top />
          <P k="guide.seasons_3" top />

          <H k="guide.tackle_title" />
          <P k="guide.tackle_intro" />
          <ul className="space-y-2 text-slate-700 list-disc ps-5 mt-4">
            {TACKLE.map(k => <li key={k}>{rich(t(`guide.tackle_${k}`), tags)}</li>)}
          </ul>
          <P k="guide.tackle_outro" top />

          <H k="guide.spots_title" />
          <P k="guide.spots_intro" />
          <ul className="space-y-3 text-slate-700 list-disc ps-5 mt-4">
            {shownSpots.map((spot) => (
              <li key={spot.slug}>
                <Link
                  href={`/spots/${spot.slug}`}
                  className="text-teal-800 hover:text-teal-800 font-medium transition-colors"
                >
                  {spot.name}
                </Link>
                {' — '}
                {t(`guide.spot_${spot.key}`)}
              </li>
            ))}
          </ul>
          <P k="guide.spots_outro" top />

          <H k="guide.safety_title" />
          <P k="guide.safety_1" />
          <P k="guide.safety_2" top />
          <P k="guide.safety_3" top />

          <H k="guide.next_title" />
          <P k="guide.next_text" />
        </div>
      </div>
    </div>
  );
}
