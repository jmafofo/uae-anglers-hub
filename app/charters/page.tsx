/* eslint-disable @next/next/no-img-element */
import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, Clock, Users, ArrowRight } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import PageHero from '@/components/PageHero';
import SpotPhoto from '@/components/SpotPhoto';
import { charterHarbour } from '@/lib/charter-photo';

export const metadata: Metadata = {
  title: 'UAE fishing charters',
  description:
    'Find fishing charters across the UAE. Deep-sea, inshore and offshore trips from Dubai, Abu Dhabi, Fujairah, RAK and more. Targeting Kingfish, Sailfish, Dorado, Tuna and Giant Trevally.',
  alternates: { canonical: 'https://uaeangler.com/charters' },
};
export const dynamic = 'force-dynamic';

type Charter = {
  id: string; slug: string; name: string; location: string | null; emirate: string | null; coast: string | null; charter_type: string[] | null;
  price_aed: number | null; duration: string | null; capacity: number | null; target_species: string[] | null; photo_urls: string[] | null;
};
const COASTS = ['Persian Gulf', 'Gulf of Oman'];
const TIPS = [
  ['Book early', 'Good boats fill up, especially from October to March. Ask at least a week ahead for weekends.'],
  ['Ask about bait and tackle', 'Confirm whether live bait, lures and jigging gear are included, and what costs extra.'],
  ['Check the licence', 'Commercial fishing vessels in the UAE need a MOCCAE licence. Ask to see it before you pay.'],
  ['Agree the weather plan', 'Ask what happens if the captain cancels for wind: a new date, or your money back.'],
];

export default async function ChartersPage({ searchParams }: { searchParams: Promise<{ coast?: string; fish?: string }> }) {
  const params = await searchParams;
  const coast = COASTS.includes(params.coast ?? '') ? params.coast! : '';
  const fish = typeof params.fish === 'string' ? params.fish : '';
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data, error } = await supabase.from('charters')
    .select('id, slug, name, location, emirate, coast, charter_type, price_aed, duration, capacity, target_species, photo_urls').order('name');
  const all = (data ?? []) as Charter[];
  const species = [...new Set(all.flatMap(c => c.target_species ?? []))].sort();
  const charters = all.filter(c => (!coast || c.coast === coast || c.coast === 'Both') && (!fish || c.target_species?.includes(fish)));
  const link = (next: { coast?: string; fish?: string }) => {
    const q = new URLSearchParams();
    const c = next.coast ?? coast, f = next.fish ?? fish;
    if (c) q.set('coast', c);
    if (f) q.set('fish', f);
    return `/charters${q.size ? `?${q}` : ''}`;
  };

  return (
    <div className="pb-20">
      <PageHero wide
        eyebrow="Fishing charters"
        title={<>Book a boat.<br />Fish UAE waters properly.</>}
        intro="From Dubai Marina inshore trips to blue water off Dibba: find the trip for your target species, experience and budget."
        photo={{ src: '/strips/al-rams-beach.jpg', alt: 'Boats moored below the mountains at Al Rams', caption: 'Al Rams, Ras Al Khaimah' }}
      >
        <a href="#charters" className="coastal-button">Browse trips</a>
      </PageHero>

      <div className="coastal-wrap">
        <section className="grid gap-10 border-b border-slate-200 py-12 sm:grid-cols-2">
          {[
            ['Persian Gulf', 'Calmer, shallower water. Best for hammour, zubaidi, shari and bottom fishing over reef structure.', 'Dubai · Abu Dhabi · Sharjah · Ajman · Umm Al Quwain · Ras Al Khaimah'],
            ['Gulf of Oman', 'Deeper, cooler, richer water. The pelagic ground: dorado, sailfish, yellowfin tuna, wahoo and giant trevally.', 'Fujairah · Dibba · Khor Fakkan · Kalba'],
          ].map(([name, text, ports]) => <div key={name}><h2 className="font-serif text-2xl text-[#15313f]">{name}</h2><p className="mt-3 leading-relaxed text-slate-600">{text}</p><p className="mt-3 text-sm text-teal-800">{ports}</p></div>)}
        </section>

        <section id="charters" className="scroll-mt-20 py-12">
          <h2 className="coastal-heading">Fishing trips across the UAE</h2>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <nav aria-label="Coast" className="flex flex-wrap gap-2">
              {['', ...COASTS].map(c => <Link key={c} href={link({ coast: c }) + '#charters'} aria-current={coast === c ? 'true' : undefined} className="coastal-chip">{c || 'Both coasts'}</Link>)}
            </nav>
            <form action="/charters" className="flex items-center gap-2">
              {coast && <input type="hidden" name="coast" value={coast} />}
              <label className="sr-only" htmlFor="fish">Target species</label>
              <select id="fish" name="fish" defaultValue={fish} key={fish} className="coastal-input !min-h-11 !w-48 !py-2 text-sm"><option value="">Any species</option>{species.map(s => <option key={s}>{s}</option>)}</select>
              <button className="coastal-button secondary !min-h-11 !px-4 !py-2">Show</button>
            </form>
            <p className="text-sm text-slate-600 sm:ms-auto">{charters.length} {charters.length === 1 ? 'trip' : 'trips'}</p>
          </div>

          {error ? <p role="alert" className="mt-8 rounded-xl border border-slate-200 bg-white p-8">Charters couldn’t be loaded. Please try again shortly.</p>
            : charters.length === 0 ? <div className="mt-8 rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-600"><p>No trips match.</p><Link href="/charters#charters" className="coastal-text-link mt-3 inline-block">Show every trip</Link></div>
            : <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {charters.map(c => {
                const harbour = charterHarbour(c), own = c.photo_urls?.[0];
                return <Link key={c.id} href={`/charters/${c.slug}`} className="coastal-card group">
                  <div className="relative aspect-[16/9] overflow-hidden bg-slate-200">
                    {own ? <img src={own} alt={c.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                      : harbour && <><SpotPhoto spot={harbour} sizes="(max-width:1024px) 100vw, 580px" /><span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs text-slate-800">Location: {harbour.name}</span></>}
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div><h3 className="font-serif text-2xl text-[#15313f] group-hover:text-teal-800">{c.name}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin size={14} />{c.location}</p></div>
                      {c.price_aed != null && <p className="shrink-0 text-right"><span className="block text-xs text-slate-600">From</span><span className="text-lg font-semibold text-[#15313f]">AED {c.price_aed.toLocaleString('en-AE')}</span></p>}
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-slate-700">{(c.target_species ?? []).join(' · ')}</p>
                    <p className="mt-auto flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-4 text-sm text-slate-600 [&]:mt-5"><span className="flex items-center gap-1.5"><Clock size={14} />{c.duration}</span>{c.capacity && <span className="flex items-center gap-1.5"><Users size={14} />Up to {c.capacity}</span>}<span>{c.coast}</span></p>
                  </div>
                </Link>;
              })}
            </div>}
        </section>

        <section className="border-t border-slate-200 py-12">
          <h2 className="coastal-heading">Before you book</h2>
          <dl className="mt-6 grid gap-x-12 gap-y-6 sm:grid-cols-2">{TIPS.map(([title, text]) => <div key={title}><dt className="font-semibold text-[#15313f]">{title}</dt><dd className="mt-1 leading-relaxed text-slate-600">{text}</dd></div>)}</dl>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-slate-200 bg-white p-8">
          <div><h2 className="font-serif text-2xl text-[#15313f]">Run a charter business?</h2><p className="mt-2 max-w-lg text-slate-600">Put your boat, your photos and your calendar in front of people planning a day on UAE water.</p></div>
          <Link href="/advertise" className="coastal-button">List your charter <ArrowRight size={16} /></Link>
        </section>
      </div>
    </div>
  );
}
