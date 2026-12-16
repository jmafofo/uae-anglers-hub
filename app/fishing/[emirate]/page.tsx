import Link from 'next/link';
import { notFound } from 'next/navigation';
import SpotCard from '@/components/SpotCard';
import { emirates, fishingSpots } from '@/lib/spots';
import { publicMetadata, breadcrumbs, jsonLd } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import { localizeSpot } from '@/lib/i18n/content';
import { ShieldCheck } from 'lucide-react';
import { licenceKey } from '@/lib/licence-rules';

// One line on each emirate's coast, as phrase keys.
const COAST: Record<string, string> = { 'Abu Dhabi': 'emirate.coast_abu_dhabi', Dubai: 'emirate.coast_dubai', Sharjah: 'emirate.coast_sharjah', Ajman: 'emirate.coast_ajman', 'Umm Al Quwain': 'emirate.coast_umm_al_quwain', 'Ras Al Khaimah': 'emirate.coast_ras_al_khaimah', Fujairah: 'emirate.coast_fujairah' };

const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');
type Props = { params: Promise<{ emirate: string }> };
export function generateStaticParams() { return emirates.map(name => ({ emirate: slug(name) })); }
export async function generateMetadata({ params }: Props) {
  const { emirate } = await params;
  const name = emirates.find(name => slug(name) === emirate);
    if (!name) return { robots: { index: false } };
  const spots = fishingSpots.filter(spot => spot.emirate === name);
  const species = [...new Set(spots.flatMap(spot => spot.species))].slice(0, 4);
  return publicMetadata(`/fishing/${emirate}`, `Fishing Spots in ${name}: ${spots.length} Places to Fish, Licence & Tides`, `${spots.length} fishing spots in ${name} with directions, a 7-day biting index and tides, the local licence rules, and what anglers catch there${species.length ? `: ${species.join(', ')}` : ''}.`);
}
export default async function EmirateFishingPage({ params }: Props) {
  const { emirate } = await params;
  const name = emirates.find(name => slug(name) === emirate);
  if (!name) notFound();
  const spots = fishingSpots.filter(spot => spot.emirate === name);
  const species = [...new Set(spots.flatMap(spot => spot.species))];
  const { t, dir, locale } = await getT();
  const shown = await Promise.all(spots.map(x => localizeSpot(x, locale)));
  return <div dir={dir} className="coastal-page min-h-screen pb-16 pt-24">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs([{ name: 'UAEAngler', path: '/' }, { name: 'Fishing spots', path: '/spots' }, { name: `Fishing in ${name}`, path: `/fishing/${emirate}` }])) }} />
    <div className="coastal-wrap">
      <Link href="/spots" className="text-teal-800 underline">{t('emirate.all_spots')}</Link>
      <h1 className="mt-6 font-serif text-4xl text-slate-900 sm:text-5xl">{t('emirate.title', { name })}</h1>
      <p className="mt-5 max-w-3xl text-lg text-slate-600">{t(COAST[name])} {t('emirate.intro', { n: spots.length, name })}</p>
      <section aria-labelledby="licence-heading" className="mt-8 max-w-3xl rounded-2xl border border-teal-700/25 bg-teal-50/60 p-6">
        <h2 id="licence-heading" className="flex items-center gap-2 font-semibold text-slate-900"><ShieldCheck size={20} strokeWidth={1.6} className="text-teal-800" />{t('emirate.licence_title', { name })}</h2>
        <p className="mt-2 text-slate-700">{t(licenceKey(name))}</p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium"><Link href="/fishing-licence" className="text-teal-800 underline">{t('lic.how_link')}</Link><Link href="/regulations" className="text-teal-800 underline">{t('licence.link')}</Link></p>
      </section>
      <nav aria-label={t('emirate.plan_label')} className="my-8 flex flex-wrap gap-5 text-teal-800 underline">
        <Link href="/regulations">{t('emirate.link_rules')}</Link><Link href="/weather">{t('emirate.link_weather')}</Link><Link href="/charters">{t('emirate.link_charters')}</Link><Link href="/shop">{t('emirate.link_shop')}</Link>
      </nav>
      <h2 className="mb-6 text-2xl font-semibold text-slate-900">{t('emirate.where', { name })}</h2>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{shown.map(spot => <SpotCard key={spot.id} spot={spot} />)}</div>
      <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-7">
        <h2 className="text-2xl font-semibold text-slate-900">{t('emirate.species_title')}</h2>
        <p className="mt-4 text-slate-600">{t('emirate.species_text', { list: species.join(', ') })}</p>
        <Link href="/species" className="mt-4 inline-block text-teal-800 underline">{t('emirate.identify')}</Link>
      </section>
      <nav aria-label={t('emirate.others_label')} className="mt-8 flex flex-wrap gap-4">{emirates.filter(other => other !== name).map(other => <Link key={other} href={`/fishing/${slug(other)}`} className="text-teal-800 underline">{t('emirate.title', { name: other })}</Link>)}</nav>
    </div>
  </div>;
}
