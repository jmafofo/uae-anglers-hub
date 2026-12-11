import Link from 'next/link';
import { ArrowLeft, Camera, Sparkles, TriangleAlert } from 'lucide-react';
import { discoveredText, type DiscoveredSpecies } from '@/lib/field-data';
import type { getT } from '@/lib/i18n/server';

type T = Awaited<ReturnType<typeof getT>>['t'];

/** "Newly recorded" for native fish new to the guide; "Non-native" for introduced or invasive ones. */
export function DiscoveredBadge({ s, t }: { s: DiscoveredSpecies; t: T }) {
  const nonNative = s.status !== 'native';
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${nonNative ? 'bg-amber-50 text-amber-900 border border-amber-200' : 'bg-teal-50 text-teal-900 border border-teal-200'}`}>
    {nonNative ? <TriangleAlert size={13} /> : <Sparkles size={13} />}
    {nonNative ? (s.status === 'invasive' ? t('field.badge_invasive') : t('field.badge_introduced')) : t('field.badge_new')}
  </span>;
}

/** Species confirmed from anglers' reports, shown above the main guide. */
export function DiscoveredSection({ items, t, locale }: { items: DiscoveredSpecies[]; t: T; locale: string }) {
  if (!items.length) return null;
  return <section className="mb-10">
    <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{t('field.recorded_title')}</h2>
    <p className="mt-2 max-w-2xl text-slate-600">{t('field.recorded_intro')}</p>
    <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map(s => { const tx = discoveredText(s, locale); return (
      <Link key={s.slug} href={`/species/${s.slug}`} className="coastal-card group">
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {s.photoUrl ? <img src={s.photoUrl} alt={tx.name} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center px-8 text-center font-serif text-xl italic text-slate-600">{s.scientificName}</div>}
          <span className="absolute start-4 top-4"><DiscoveredBadge s={s} t={t} /></span>
        </div>
        <div className="flex flex-1 flex-col p-6">{s.family && <p className="text-xs uppercase tracking-wider text-teal-800">{s.family}</p>}<h3 className="mt-2 text-xl font-semibold text-slate-900 group-hover:text-teal-800">{tx.name}</h3><p className="mt-1 text-sm italic text-slate-500" dir="ltr">{s.scientificName}</p></div>
      </Link>); })}
    </div>
  </section>;
}

/** The page of a species confirmed from anglers' reports. */
export function DiscoveredDetail({ s, t, dir, firstSeen, locale }: { s: DiscoveredSpecies; t: T; dir: 'ltr' | 'rtl'; firstSeen: string; locale: string }) {
  const tx = discoveredText(s, locale);
  return <div dir={dir} className="min-h-screen px-4 pb-16 pt-24">
    <div className="mx-auto max-w-3xl">
      <Link href="/species" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#15313f]"><ArrowLeft className="h-4 w-4 rtl:rotate-180" />{t('field.back_to_guide')}</Link>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.photoUrl && <img src={s.photoUrl} alt={tx.name} className="max-h-[28rem] w-full object-cover" />}
        <div className="p-6 sm:p-8">
          <DiscoveredBadge s={s} t={t} />
          {s.family && <p className="mt-4 text-xs uppercase tracking-wider text-teal-800">{s.family}</p>}
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#15313f]">{tx.name}</h1>
          <p className="mt-1 text-lg italic text-slate-500" dir="ltr">{s.scientificName}</p>
          <p className="mt-5 text-slate-700">{s.status === 'native' ? t('field.native_explainer', { date: firstSeen }) : t('field.nonnative_explainer', { date: firstSeen })}</p>
          {/* English stays left-to-right inside a right-to-left page; a translation follows the page. */}
          {tx.description && <p className="mt-4 text-lg leading-relaxed text-slate-700" dir={tx.translated ? undefined : 'ltr'} lang={tx.translated ? undefined : 'en'}>{tx.description}</p>}
          <div className="mt-6 rounded-xl bg-[#f1f6f5] p-4 text-sm text-slate-700"><p className="flex items-start gap-2"><Camera size={16} className="mt-0.5 shrink-0 text-teal-800" />{t('field.report_one')}</p><Link href="/ocean-sentinel" className="mt-2 inline-block font-medium text-teal-800 underline">{t('field.get_app')}</Link></div>
        </div>
      </div>
    </div>
  </div>;
}
