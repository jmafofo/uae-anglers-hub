import { MARINAS, PLACEHOLDER_FILTER } from '@/lib/marinas';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { Search } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { fishingSpots } from '@/lib/spots';
import { fishSpecies } from '@/lib/species';
import { filterSpots, matchesSpecies } from '@/lib/discovery';
import speciesPhotos from '@/lib/species-images';
import SpotPhoto from '@/components/SpotPhoto';
import { getT } from '@/lib/i18n/server';
import { english } from '@/lib/i18n/messages';

export const metadata: Metadata = { title: 'Search', robots: { index: false } };
export const dynamic = 'force-dynamic';

const GUIDES = [
  ['/beginners-guide', 'search.g_beginners_guide', 'licence start tackle essentials learn first'],
  ['/regulations', 'search.g_regulations', 'licence permit rules size limit ban closed season legal'],
  ['/conservation', 'search.g_conservation', 'protected species reserves release'],
  ['/weather', 'search.g_weather', 'wind waves tide forecast'],
  ['/lounges', 'search.g_lounges', 'talk chat community'],
  ['/clubs', 'search.g_clubs', 'join group'],
  ['/tournaments', 'search.g_tournaments', 'competition leaderboard'],
  ['/catch-of-the-month', 'search.g_catch_of_the_month', 'vote contest'],
  ['/videos', 'search.g_videos', 'vote watch film'],
  ['/ocean-sentinel', 'search.g_ocean_sentinel', 'identify fish app android'],
  ['/dealers/join', 'search.g_dealers_join', 'shop business store'],
  ['/advertise', 'search.g_advertise', 'sponsor banner'],
  ['/contact', 'search.g_contact', 'help support email'],
];
// PostgREST reads these as syntax inside an or() filter.
const safe = (q: string) => q.replace(/[,()*%\\"':.]/g, ' ').trim();

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { t, dir } = await getT();
  const raw = (await searchParams).q;
  const q = typeof raw === 'string' ? raw.trim().slice(0, 80) : '';
  const words = q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const spots = q ? filterSpots(fishingSpots, { q }).slice(0, 6) : [];
  const species = q ? fishSpecies.filter(s => matchesSpecies(s, q)).slice(0, 8) : [];
  const guides = q ? GUIDES.filter(([, key, tags]) => words.every(w => `${english[key] ?? ''} ${t(key)} ${tags}`.toLocaleLowerCase().includes(w))) : [];
  type Row = { href: string; title: string; detail: string };
  let charters: Row[] = [], gear: Row[] = [], threads: Row[] = [], partial = false;
  const term = safe(q);
  if (term) {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const [c, l, th] = await Promise.all([
      sb.from('charters').select('slug, name, location').eq('status', 'published').not('slug', 'in', PLACEHOLDER_FILTER).or(`name.ilike.*${term}*,location.ilike.*${term}*`).limit(5),
      sb.from('listings').select('id, title, price, emirate').eq('is_active', true).eq('is_sold', false).ilike('title', `%${term}%`).limit(6),
      sb.from('forum_threads').select('id, title').eq('visibility', 'public').ilike('title', `%${term}%`).limit(5),
    ]);
    partial = Boolean(c.error || l.error || th.error);
    charters = (c.data ?? []).map(x => ({ href: `/charters/${x.slug}`, title: x.name, detail: x.location ?? '' }));
    charters.push(...MARINAS.filter(m => words.every(w => `${m.name} ${m.emirate} ${m.fish.join(' ')} charter boat marina`.toLocaleLowerCase().includes(w))).map(m => ({ href: `/charters/${m.slug}`, title: t('search.charter_from', { name: m.name }), detail: m.emirate })));
    gear = (l.data ?? []).map(x => ({ href: `/shop/${x.id}`, title: x.title, detail: [x.price != null ? `AED ${Number(x.price).toLocaleString('en-AE')}` : t('search.ask_price'), x.emirate].filter(Boolean).join(' · ') }));
    threads = (th.data ?? []).map(x => ({ href: `/forum/thread/${x.id}`, title: x.title, detail: t('search.forum') }));
  }
  const none = q && !spots.length && !species.length && !guides.length && !charters.length && !gear.length && !threads.length;

  return <div dir={dir} className="coastal-page min-h-screen pb-20"><div className="coastal-wrap max-w-5xl py-12">
    <h1 className="coastal-heading">{t('search.title')}</h1>
    <form action="/search" role="search" className="mt-6 flex gap-3">
      <label className="relative flex-1"><span className="sr-only">{t('search.sr_label')}</span><Search size={19} className="absolute start-4 top-4 text-teal-800" /><input type="search" name="q" defaultValue={q} key={q} autoFocus={!q} placeholder={t('search.placeholder')} className="coastal-input" style={{ paddingInlineStart: '2.9rem' }} /></label>
      <button className="coastal-button">{t('search.button')}</button>
    </form>
    {!q && <p className="mt-6 text-slate-600">{t('search.hint')}</p>}
    {partial && <p role="status" className="mt-6 text-sm text-amber-800">{t('search.partial')}</p>}
    {none && !partial && <p className="mt-10 rounded-xl border border-slate-200 bg-white p-8 text-slate-700">{t('search.none_before', { q })}<Link href="/assistant" className="coastal-text-link">{t('search.none_link')}</Link>{t('search.none_after')}</p>}
    {species.length > 0 && <Section title={t('search.species')} more={t('search.see_all')} href={`/species?q=${encodeURIComponent(q)}`}><div className="grid grid-cols-2 gap-4 md:grid-cols-4">{species.map(s => { const photo = (speciesPhotos as Record<string, string[]>)[s.slug]?.[0]; return <Link key={s.slug} href={`/species/${s.slug}`} className="coastal-card"><div className="relative aspect-[4/3] bg-white">{photo ? <Image src={photo} alt="" fill sizes="240px" className="object-contain" /> : <div className="flex h-full items-center justify-center bg-slate-50 px-4 text-center font-serif italic text-slate-600">{s.scientificName}</div>}</div><p className="p-4 text-sm font-semibold">{s.name}</p></Link>; })}</div></Section>}
    {spots.length > 0 && <Section title={t('search.spots')} more={t('search.see_all')} href={`/spots?q=${encodeURIComponent(q)}`}><div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">{spots.map(s => <Link key={s.slug} href={`/spots/${s.slug}`} className="coastal-card"><div className="relative aspect-[16/10] bg-slate-200"><SpotPhoto spot={s} sizes="320px" /></div><p className="p-4"><span className="block text-sm font-semibold">{s.name}</span><span className="text-sm text-slate-600">{s.emirate}</span></p></Link>)}</div></Section>}
    {charters.length > 0 && <Section title={t('search.charters')}><List rows={charters} /></Section>}
    {gear.length > 0 && <Section title={t('search.shop')}><List rows={gear} /></Section>}
    {threads.length > 0 && <Section title={t('search.forum')}><List rows={threads} /></Section>}
    {guides.length > 0 && <Section title={t('search.guides')}><List rows={guides.map(([href, key]) => ({ href, title: t(key), detail: '' }))} /></Section>}
  </div></div>;
}
function Section({ title, href, more, children }: { title: string; href?: string; more?: string; children: React.ReactNode }) {
  return <section className="mt-12"><div className="mb-4 flex items-end justify-between gap-4"><h2 className="font-serif text-2xl text-[#15313f]">{title}</h2>{href && <Link href={href} className="coastal-text-link">{more}</Link>}</div>{children}</section>;
}
function List({ rows }: { rows: { href: string; title: string; detail: string }[] }) {
  return <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{rows.map(r => <li key={r.href}><Link href={r.href} className="flex flex-wrap justify-between gap-2 px-5 py-4 hover:bg-slate-50"><span className="font-medium">{r.title}</span><span className="text-sm text-slate-600">{r.detail}</span></Link></li>)}</ul>;
}
