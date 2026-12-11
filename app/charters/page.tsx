/* eslint-disable @next/next/no-img-element */
import { localizeMarina } from '@/lib/i18n/content';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { MapPin, Clock, Users, ArrowRight } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import PageHero from '@/components/PageHero';
import { MARINAS, PLACEHOLDER_FILTER, REGISTER_HREF } from '@/lib/marinas';
import { getT } from '@/lib/i18n/server';
import { vocab } from '@/lib/i18n/vocab';

export const metadata: Metadata = {
  title: 'UAE fishing charters by marina',
  description: 'See the marinas UAE fishing trips leave from, what each coast fishes for, and the charter operators registered with UAEAngler.',
  alternates: { canonical: 'https://uaeangler.com/charters' },
};
export const dynamic = 'force-dynamic';

type Charter = {
  id: string; slug: string; name: string; location: string | null; coast: string | null;
  price_aed: number | null; duration: string | null; capacity: number | null; target_species: string[] | null; photo_urls: string[] | null;
};
const COASTS = ['Persian Gulf', 'Gulf of Oman'];
const TIPS = ['early', 'bait', 'licence', 'weather'];

export default async function ChartersPage({ searchParams }: { searchParams: Promise<{ coast?: string; fish?: string }> }) {
  const params = await searchParams;
  const { t, dir, locale } = await getT();
  const coast = COASTS.includes(params.coast ?? '') ? params.coast! : '';
  const fish = typeof params.fish === 'string' ? params.fish : '';
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data, error } = await supabase.from('charters')
    .select('id, slug, name, location, coast, price_aed, duration, capacity, target_species, photo_urls').eq('status', 'published').not('slug', 'in', PLACEHOLDER_FILTER).order('name');
  const all = (data ?? []) as Charter[];
  const species = [...new Set([...MARINAS.flatMap(m => m.fish), ...all.flatMap(c => c.target_species ?? [])])].sort();
  const marinas = await Promise.all(MARINAS.filter(m => (!coast || m.coast === coast) && (!fish || m.fish.includes(fish))).map(m => localizeMarina(m, locale)));
  const charters = all.filter(c => (!coast || c.coast === coast || c.coast === 'Both') && (!fish || c.target_species?.includes(fish)));
  const link = (next: { coast?: string; fish?: string }) => {
    const q = new URLSearchParams();
    const c = next.coast ?? coast, f = next.fish ?? fish;
    if (c) q.set('coast', c);
    if (f) q.set('fish', f);
    return `/charters${q.size ? `?${q}` : ''}`;
  };

  return (
    <div dir={dir} className="pb-20">
      <PageHero wide
        eyebrow={t('charters.eyebrow')}
        title={<>{t('charters.title_1')}<br />{t('charters.title_2')}</>}
        intro={t('charters.intro')}
        photo={{ src: '/strips/fujairah-marina.jpg', alt: t('charters.hero_alt'), caption: t('charters.hero_caption') }}
      >
        <div className="flex flex-wrap gap-3"><a href="#charters" className="coastal-button">{t('charters.see_marinas')}</a><Link href={REGISTER_HREF} className="coastal-button secondary">{t('charters.register')}</Link></div>
      </PageHero>

      <div className="coastal-wrap">
        <section className="grid gap-10 border-b border-slate-200 py-12 sm:grid-cols-2">
          {[
            ['Persian Gulf', t('charters.gulf_text'), t('charters.gulf_ports')],
            ['Gulf of Oman', t('charters.oman_text'), t('charters.oman_ports')],
          ].map(([name, text, ports]) => <div key={name}><h2 className="font-serif text-2xl text-[#15313f]">{vocab(t, 'coast', name)}</h2><p className="mt-3 leading-relaxed text-slate-600">{text}</p><p className="mt-3 text-sm text-teal-800">{ports}</p></div>)}
        </section>

        <section id="charters" className="scroll-mt-20 py-12">
          <h2 className="coastal-heading">{t('charters.where_from')}</h2>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <nav aria-label={t('spp.coast')} className="flex flex-wrap gap-2">
              {['', ...COASTS].map(c => <Link key={c} href={link({ coast: c }) + '#charters'} aria-current={coast === c ? 'true' : undefined} className="coastal-chip">{c ? vocab(t, 'coast', c) : t('charters.both_coasts')}</Link>)}
            </nav>
            <form action="/charters" className="flex items-center gap-2">
              {coast && <input type="hidden" name="coast" value={coast} />}
              <label className="sr-only" htmlFor="fish">{t('charters.target_species')}</label>
              <select id="fish" name="fish" defaultValue={fish} key={fish} className="coastal-input !min-h-11 !w-48 !py-2 text-sm"><option value="">{t('charters.any_species')}</option>{species.map(s => <option key={s}>{s}</option>)}</select>
              <button className="coastal-button secondary !min-h-11 !px-4 !py-2">{t('charters.show')}</button>
            </form>
            <p className="text-sm text-slate-600 sm:ms-auto">{marinas.length === 1 ? t('charters.one_marina') : t('charters.n_marinas', { n: marinas.length })}</p>
          </div>

          {marinas.length === 0 ? <div className="mt-8 rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-600"><p>{t('charters.no_marinas')}</p><Link href="/charters#charters" className="coastal-text-link mt-3 inline-block">{t('charters.show_every')}</Link></div>
            : <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {marinas.map(m => <Link key={m.slug} href={`/charters/${m.slug}`} className="coastal-card group">
                <div className="relative aspect-[16/9] overflow-hidden bg-slate-200">
                  <Image src={m.photo} alt={m.alt} fill sizes="(max-width:1024px) 100vw, 580px" className="object-cover" />
                  {m.caption !== m.name && <span className="absolute start-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs text-slate-800">{m.caption}</span>}
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-serif text-2xl text-[#15313f] group-hover:text-teal-800">{m.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin size={14} />{m.emirate} · {vocab(t, 'coast', m.coast)}</p>
                  <p className="mt-4 text-sm leading-relaxed text-slate-700">{m.fish.join(' · ')}</p>
                  <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">{m.styles}</p>
                </div>
              </Link>)}
            </div>}
        </section>

        <section className="border-t border-slate-200 py-12">
          <h2 className="coastal-heading">{t('charters.registered')}</h2>
          {error ? <p role="alert" className="mt-6 rounded-xl border border-slate-200 bg-white p-8">{t('charters.load_error')}</p>
            : charters.length === 0 ? (all.length ? <p className="mt-4 max-w-2xl leading-relaxed text-slate-600">{t('charters.no_operator')}</p>
              : <div className="mt-6 grid gap-6 rounded-2xl border border-slate-200 bg-white p-8 lg:grid-cols-[1.4fr_1fr]">
                  <div><p className="coastal-eyebrow">{t('charters.opening')}</p><h3 className="mt-3 font-serif text-2xl text-[#15313f]">{t('charters.checked_title')}</h3><p className="mt-3 max-w-xl leading-relaxed text-slate-600">{t('charters.checked_text')}</p></div>
                  <div className="flex flex-col justify-center gap-3"><Link href={REGISTER_HREF} className="coastal-button">{t('charters.register_boat')}</Link><Link href="/weekly-updates" className="rounded-xl border border-slate-300 px-6 py-3 text-center text-sm font-semibold text-[#15313f] hover:bg-slate-50">{t('charters.weekly')}</Link></div>
                </div>)
            : <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {charters.map(c => <Link key={c.id} href={`/charters/${c.slug}`} className="coastal-card group">
                {c.photo_urls?.[0] && <div className="relative aspect-[16/9] overflow-hidden bg-slate-200"><img src={c.photo_urls[0]} alt={c.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /></div>}
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div><h3 className="font-serif text-2xl text-[#15313f] group-hover:text-teal-800">{c.name}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin size={14} />{c.location}</p></div>
                    {c.price_aed != null && <p className="shrink-0 text-end"><span className="block text-xs text-slate-600">{t('charters.from')}</span><span className="text-lg font-semibold text-[#15313f]">AED {c.price_aed.toLocaleString('en-AE')}</span></p>}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-700">{(c.target_species ?? []).join(' · ')}</p>
                  <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-4 text-sm text-slate-600">{c.duration && <span className="flex items-center gap-1.5"><Clock size={14} />{c.duration}</span>}{c.capacity && <span className="flex items-center gap-1.5"><Users size={14} />{t('charters.up_to', { n: c.capacity })}</span>}<span>{vocab(t, 'coast', c.coast)}</span></p>
                </div>
              </Link>)}
            </div>}
        </section>

        <section className="border-t border-slate-200 py-12">
          <h2 className="coastal-heading">{t('charters.before_book')}</h2>
          <dl className="mt-6 grid gap-x-12 gap-y-6 sm:grid-cols-2">{TIPS.map(tip => <div key={tip}><dt className="font-semibold text-[#15313f]">{t(`charters.tip_${tip}_title`)}</dt><dd className="mt-1 leading-relaxed text-slate-600">{t(`charters.tip_${tip}_text`)}</dd></div>)}</dl>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-slate-200 bg-white p-8">
          <div><h2 className="font-serif text-2xl text-[#15313f]">{t('charters.run_business')}</h2><p className="mt-2 max-w-lg text-slate-600">{t('charters.run_text')}</p></div>
          <Link href={REGISTER_HREF} className="coastal-button">{t('charters.register')} <ArrowRight size={16} className="rtl:rotate-180" /></Link>
        </section>
      </div>
    </div>
  );
}
