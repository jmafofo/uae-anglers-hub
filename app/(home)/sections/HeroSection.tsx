import Link from 'next/link';
import { Suspense } from 'react';
import { SponsoredGear } from '@/components/SponsoredGear';
import SponsoredFilms from '@/components/SponsoredFilms';
import HeroBrandSpotlight from '@/components/HeroBrandSpotlight';
import RealWaterBackdrop from '@/components/RealWaterBackdrop';
import { Search, ChevronDown, MapPin, Gauge, Fish, Anchor, ShoppingBag, Users, Trophy, Smartphone, type LucideIcon } from 'lucide-react';
import { emirates } from '@/lib/spots';
import { getT } from '@/lib/i18n/server';

// Labels are phrase keys, translated at render.
const FEATURES: [string, string, LucideIcon][] = [
  ['/spots', 'hero.feature_spots', MapPin],
  ['/weather', 'hero.feature_weather', Gauge],
  ['/species', 'hero.feature_species', Fish],
  ['/charters', 'hero.feature_charters', Anchor],
  ['/shop', 'hero.feature_shop', ShoppingBag],
  ['/community', 'hero.feature_community', Users],
  ['/catch-of-the-month', 'hero.feature_catch_month', Trophy],
  ['/downloads', 'hero.feature_app', Smartphone],
];

export async function HeroSection({ spotCount, speciesCount }: { spotCount: number; speciesCount: number }) {
  const { t } = await getT();
  return <section className="coastal-hero">
    <div className="coastal-cinematic relative isolate overflow-hidden">
    <RealWaterBackdrop />
    <div className="coastal-wrap coastal-hero-wide relative z-[1] grid items-center gap-10 py-10 pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12 lg:pt-16 lg:pb-20 min-[1440px]:grid-cols-[minmax(0,.8fr)_minmax(0,1.4fr)] min-[1440px]:gap-14 hero-grid">
      <div className="max-w-2xl">
        <p className="coastal-eyebrow">{t('hero.eyebrow')}</p>
        <h1 className="coastal-display mt-5 lg:mt-4">{t('hero.title_1')}<br />{t('hero.title_2')} <em>{t('hero.title_3')}</em></h1>
        <p className="hero-intro mt-6 max-w-lg text-lg leading-relaxed text-[#293f4c] lg:mt-5 lg:text-base">{t('hero.intro')}</p>
        <ul className="hero-features mt-5 grid max-w-lg grid-cols-2 gap-x-5 gap-y-2 text-sm">
          {FEATURES.map(([href, label, Icon]) => <li key={href}><Link href={href} className="flex items-center gap-2 text-[#205b52] hover:underline"><Icon size={16} strokeWidth={1.7} className="shrink-0" />{t(label)}</Link></li>)}
        </ul>
        <div className="hero-ctas mt-8 flex flex-wrap gap-3 lg:mt-6"><Link className="coastal-button" href="/spots">{t('hero.cta_spots')}</Link><Link className="coastal-button secondary" href="/community">{t('hero.cta_community')}</Link></div>
        <div className="hero-stats mt-10 flex flex-wrap gap-x-8 gap-y-4 border-t border-slate-200 pt-6 lg:mt-7 lg:pt-5">
          {[[spotCount, t('hero.stat_spots')], [speciesCount, t('hero.stat_species')], [7, t('hero.stat_emirates')]].map(([value, label]) => <div key={label}><strong className="block text-2xl font-medium tracking-tight text-slate-900">{value}</strong><span className="text-sm text-[#293f4c]">{label}</span></div>)}
        </div>
        <div className="mt-8 max-w-md lg:mt-6"><HeroBrandSpotlight /></div>
      </div>
      <div className="min-w-0"><Suspense fallback={<div className="aspect-video rounded-2xl bg-white/70" />}><SponsoredFilms /></Suspense></div>
    </div>
    </div>
    <Suspense fallback={null}><SponsoredGear /></Suspense>
    <div className="coastal-wrap py-8">
      <form action="/spots" className="coastal-search-panel">
        <label className="min-w-0 flex-1"><span className="coastal-label">{t('hero.search_label')}</span><span className="mt-2 flex items-center gap-3"><Search size={20} className="text-teal-800" /><input name="q" type="search" placeholder={t('hero.search_placeholder')} className="w-full bg-transparent py-2 text-base outline-none" /></span></label>
        <label className="relative min-w-0 lg:w-64"><span className="coastal-label">{t('hero.emirate_label')}</span><select name="emirate" className="mt-2 w-full appearance-none bg-transparent py-2 pe-8 text-base outline-none"><option value="">{t('hero.emirate_all')}</option>{emirates.map(em => <option key={em}>{em}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute bottom-3 end-0" /></label>
        <button className="coastal-button shrink-0" type="submit">{t('hero.search_button')}</button>
      </form>
    </div>
  </section>;
}
