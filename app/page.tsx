import { Suspense } from 'react';
import Link from 'next/link';
import { TrendingNews } from '@/components/TrendingNews';
import VisitorCounter from '@/components/VisitorCounter';
import FeaturedCatch from '@/components/FeaturedCatch';
import Image from 'next/image';
import { Compass, CloudSun, BookOpen, Users, Camera, ShieldCheck } from 'lucide-react';
import { fishingSpots, emirates } from '@/lib/spots';
import { fishSpecies } from '@/lib/species';
import speciesPhotos from '@/lib/species-images';
import { HeroSection } from './(home)/sections/HeroSection';
import SpotCard from '@/components/SpotCard';
import { localizeSpot } from '@/lib/i18n/content';
import GoogleAd from '@/components/GoogleAd';
import { TodayPanel } from '@/components/home/TodayPanel';
import { OceanSentinelBand } from '@/components/home/OceanSentinelBand';
import { LicenceRules } from '@/components/home/LicenceRules';
import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import { localizedMetadata } from '@/lib/seo-locale';
import { SITE_URL, SITE_DESCRIPTION, SOCIAL_IMAGE, SOCIAL_TITLE, SOCIAL_DESCRIPTION } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  const title = t('seo.home_title');
  const description = t('seo.home_desc', { spots: fishingSpots.length, species: fishSpecies.length });
  const m = await localizedMetadata('/', title, description);
  // English keeps the brand's social card wording; other languages share the translated title.
  const social = locale === 'en' ? { title: SOCIAL_TITLE, description: SOCIAL_DESCRIPTION } : { title, description };
  return { ...m,
    openGraph: { ...m.openGraph, ...social, images: [{ url: SOCIAL_IMAGE, width: 1200, height: 630, type: 'image/jpeg', alt: 'UAEAngler — Your next great fishing day. Angling at golden hour.' }] },
    twitter: { card: 'summary_large_image', ...social, images: [SOCIAL_IMAGE] },
  };
}

// Paid placements must be checked against current booking state on every request.
export const revalidate = 0;

export default async function HomePage() {
  const { t, dir, locale } = await getT();
  const featured = ['hameem-beach', 'al-zorah-nature-reserve', 'mina-breakwater'].flatMap(slug => fishingSpots.filter(s => s.slug === slug));
  const species = fishSpecies.filter(s => (speciesPhotos as Record<string, string[]>)[s.slug]?.[0]).slice(0, 4);
  const structuredData = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'UAEAngler', alternateName: 'UAE Anglers Hub', url: SITE_URL, logo: `${SITE_URL}/logo-icon.png`, email: 'info@uaeangler.com', parentOrganization: { '@type': 'Organization', name: 'Black Pearl FZE LLC' }, areaServed: { '@type': 'Country', name: 'United Arab Emirates' } },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'UAEAngler', alternateName: 'UAE Anglers Hub', url: SITE_URL, description: SITE_DESCRIPTION, publisher: { '@id': `${SITE_URL}/#organization` }, inLanguage: 'en' },
  ] };
  return <div dir={dir} className="coastal-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
    <HeroSection spotCount={fishingSpots.length} speciesCount={fishSpecies.length} />
    <Suspense fallback={null}><TodayPanel /></Suspense>
    <section className="border-y border-slate-200 bg-white">
      <div className="coastal-wrap grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: '/spots', icon: Compass, title: t('home.quick_spots_title'), detail: t('home.quick_spots_detail') },
          { href: '/weather', icon: CloudSun, title: t('home.quick_weather_title'), detail: t('home.quick_weather_detail') },
          { href: '/species', icon: BookOpen, title: t('home.quick_species_title'), detail: t('home.quick_species_detail') },
          { href: '/log-catch', icon: Camera, title: t('home.quick_log_title'), detail: t('home.quick_log_detail') },
        ].map(({ href, icon: Icon, title, detail }) => <Link key={href} href={href} className="flex items-center gap-4 rounded-xl p-2 transition-colors hover:bg-teal-50"><Icon size={25} strokeWidth={1.5} className="shrink-0 text-teal-800" /><div><h2 className="text-sm font-semibold text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">{detail}</p></div></Link>)}
      </div>
    </section>
    <LicenceRules />
    <OceanSentinelBand />
    <section className="coastal-wrap coastal-section">
      <div className="coastal-section-heading"><div><p className="coastal-eyebrow">{t('home.spots_eyebrow')}</p><h2>{t('home.spots_title')}</h2><p>{t('home.spots_text')}</p></div><Link className="coastal-text-link" href="/spots">{t('home.spots_view_all', { n: fishingSpots.length })}</Link></div>
      <div className="mb-8 flex flex-wrap gap-2">{emirates.map(em => <Link key={em} href={`/fishing/${em.toLowerCase().replaceAll(' ', '-')}`} className="coastal-chip">{em}</Link>)}</div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{(await Promise.all(featured.map(x => localizeSpot(x, locale)))).map(spot => <SpotCard key={spot.id} spot={spot} />)}</div>
    </section>
    <Suspense fallback={null}><TrendingNews /></Suspense>
    <section className="bg-[#eaf2f1]">
      <div className="coastal-wrap coastal-section grid items-center gap-12 lg:grid-cols-2">
        <div><p className="coastal-eyebrow">{t('home.prep_eyebrow')}</p><h2 className="coastal-heading mt-4">{t('home.prep_title_1')}<br />{t('home.prep_title_2')}</h2><p className="mt-5 max-w-lg leading-relaxed text-slate-600">{t('home.prep_text')}</p><Link className="coastal-button mt-7" href="/beginners-guide">{t('home.prep_button')}</Link></div>
        <div className="space-y-3">{[
          { icon: CloudSun, title: t('home.prep_weather_title'), description: t('home.prep_weather_text'), href: '/weather' },
          { icon: ShieldCheck, title: t('home.prep_rules_title'), description: t('home.prep_rules_text'), href: '/regulations' },
          { icon: BookOpen, title: t('home.prep_confidence_title'), description: t('home.prep_confidence_text'), href: '/beginners-guide' },
        ].map(({ icon: Icon, title, description, href }) => <Link key={href} href={href} className="flex gap-4 rounded-2xl border border-white bg-white/80 p-6 hover:bg-white"><Icon size={24} strokeWidth={1.5} className="shrink-0 text-teal-800" /><div><h3 className="font-semibold text-slate-900">{title}</h3><p className="mt-1 text-sm leading-relaxed text-slate-600">{description}</p></div></Link>)}</div>
      </div>
    </section>
    <section className="coastal-wrap coastal-section">
      <div className="coastal-section-heading"><div><p className="coastal-eyebrow">{t('home.species_eyebrow')}</p><h2>{t('home.species_title')}</h2><p>{t('home.species_text')}</p></div><Link className="coastal-text-link" href="/species">{t('home.species_link')}</Link></div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{species.map(s => <Link key={s.slug} href={`/species/${s.slug}`} className="coastal-card group"><div className="relative aspect-[4/3] overflow-hidden bg-slate-100"><Image src={(speciesPhotos as Record<string, string[]>)[s.slug][0]} alt={s.name} fill sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-105" /></div><div className="p-5"><p className="text-xs font-medium uppercase tracking-wider text-teal-800">{s.habitatCategory}</p><h3 className="mt-2 text-lg font-semibold text-slate-900">{s.name}</h3><p className="mt-1 text-sm italic text-slate-500">{s.scientificName}</p></div></Link>)}</div>
    </section>
    {process.env.NEXT_PUBLIC_GOOGLE_ADS_CLIENT && <div className="coastal-wrap pb-12"><p className="mb-2 text-center text-xs text-slate-500">{t('home.advertisement')}</p><GoogleAd format="leaderboard" slot={process.env.NEXT_PUBLIC_GOOGLE_ADS_SLOT_HOME} /></div>}
    <section className="coastal-wrap pb-20"><div className="relative overflow-hidden rounded-[2rem] bg-[#112f3d] px-7 py-14 text-white sm:px-12 lg:px-16"><div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]"><div><p className="text-sm font-medium uppercase tracking-[.15em] text-teal-200">{t('home.community_eyebrow')}</p><h2 className="mt-4 max-w-xl font-serif text-4xl leading-tight sm:text-5xl">{t('home.community_title_1')}<br />{t('home.community_title_2')}</h2><p className="mt-5 max-w-xl leading-relaxed text-slate-300">{t('home.community_text')}</p></div><div className="flex flex-col gap-5"><FeaturedCatch hideWhenEmpty /><Link href="/signup" className="coastal-button light"><Users size={18} />{t('home.community_join')}</Link><Link href="/clubs" className="rounded-xl border border-white/25 px-6 py-3 text-center text-sm font-semibold hover:bg-white/10">{t('home.community_clubs')}</Link></div></div></div></section>
    <div className="border-t border-slate-200 bg-white"><div className="coastal-wrap flex flex-wrap items-center justify-between gap-4 py-7 text-sm text-slate-500"><p>{t('home.closing')}</p><div className="flex gap-6"><Link href="/research" className="hover:text-teal-800">{t('home.closing_research')}</Link><Link href="/conservation" className="hover:text-teal-800">{t('home.closing_conservation')}</Link></div></div></div>
    <VisitorCounter />
  </div>;
}
