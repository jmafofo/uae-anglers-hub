/* eslint-disable @next/next/no-img-element */
import type { Metadata } from 'next';
import { coastLabel } from '@/lib/species';
import Image from 'next/image';
import Link from 'next/link';
import { MapPin, Clock, Users, ArrowRight } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import PageHero from '@/components/PageHero';
import { MARINAS, PLACEHOLDER_FILTER, REGISTER_HREF } from '@/lib/marinas';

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
    .select('id, slug, name, location, coast, price_aed, duration, capacity, target_species, photo_urls').eq('status', 'published').not('slug', 'in', PLACEHOLDER_FILTER).order('name');
  const all = (data ?? []) as Charter[];
  const species = [...new Set([...MARINAS.flatMap(m => m.fish), ...all.flatMap(c => c.target_species ?? [])])].sort();
  const marinas = MARINAS.filter(m => (!coast || m.coast === coast) && (!fish || m.fish.includes(fish)));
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
        title={<>Charter fishing,<br />marina by marina.</>}
        intro="See where boats leave from and what they fish for. Operators appear here once they register with UAEAngler."
        photo={{ src: '/strips/fujairah-marina.jpg', alt: 'Boats moored at Fujairah marina', caption: 'Fujairah Marina' }}
      >
        <div className="flex flex-wrap gap-3"><a href="#charters" className="coastal-button">See the marinas</a><Link href={REGISTER_HREF} className="coastal-button secondary">Register your charter</Link></div>
      </PageHero>

      <div className="coastal-wrap">
        <section className="grid gap-10 border-b border-slate-200 py-12 sm:grid-cols-2">
          {[
            ['Persian Gulf', 'Calmer, shallower water. Best for hammour, zubaidi, shari and bottom fishing over reef structure.', 'Dubai · Abu Dhabi · Sharjah · Ajman · Umm Al Quwain · Ras Al Khaimah'],
            ['Gulf of Oman', 'Deeper, cooler, richer water. The pelagic ground: dorado, sailfish, yellowfin tuna, wahoo and giant trevally.', 'Fujairah · Dibba · Khor Fakkan · Kalba'],
          ].map(([name, text, ports]) => <div key={name}><h2 className="font-serif text-2xl text-[#15313f]">{coastLabel(name)}</h2><p className="mt-3 leading-relaxed text-slate-600">{text}</p><p className="mt-3 text-sm text-teal-800">{ports}</p></div>)}
        </section>

        <section id="charters" className="scroll-mt-20 py-12">
          <h2 className="coastal-heading">Where boats leave from</h2>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <nav aria-label="Coast" className="flex flex-wrap gap-2">
              {['', ...COASTS].map(c => <Link key={c} href={link({ coast: c }) + '#charters'} aria-current={coast === c ? 'true' : undefined} className="coastal-chip">{coastLabel(c) || 'Both coasts'}</Link>)}
            </nav>
            <form action="/charters" className="flex items-center gap-2">
              {coast && <input type="hidden" name="coast" value={coast} />}
              <label className="sr-only" htmlFor="fish">Target species</label>
              <select id="fish" name="fish" defaultValue={fish} key={fish} className="coastal-input !min-h-11 !w-48 !py-2 text-sm"><option value="">Any species</option>{species.map(s => <option key={s}>{s}</option>)}</select>
              <button className="coastal-button secondary !min-h-11 !px-4 !py-2">Show</button>
            </form>
            <p className="text-sm text-slate-600 sm:ms-auto">{marinas.length} {marinas.length === 1 ? 'marina' : 'marinas'}</p>
          </div>

          {marinas.length === 0 ? <div className="mt-8 rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-600"><p>No marinas match.</p><Link href="/charters#charters" className="coastal-text-link mt-3 inline-block">Show every marina</Link></div>
            : <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {marinas.map(m => <Link key={m.slug} href={`/charters/${m.slug}`} className="coastal-card group">
                <div className="relative aspect-[16/9] overflow-hidden bg-slate-200">
                  <Image src={m.photo} alt={m.alt} fill sizes="(max-width:1024px) 100vw, 580px" className="object-cover" />
                  {m.caption !== m.name && <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs text-slate-800">{m.caption}</span>}
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-serif text-2xl text-[#15313f] group-hover:text-teal-800">{m.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin size={14} />{m.emirate} · {coastLabel(m.coast)}</p>
                  <p className="mt-4 text-sm leading-relaxed text-slate-700">{m.fish.join(' · ')}</p>
                  <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">{m.styles}</p>
                </div>
              </Link>)}
            </div>}
        </section>

        <section className="border-t border-slate-200 py-12">
          <h2 className="coastal-heading">Registered operators</h2>
          {error ? <p role="alert" className="mt-6 rounded-xl border border-slate-200 bg-white p-8">Operators couldn’t be loaded. Please try again shortly.</p>
            : charters.length === 0 ? (all.length ? <p className="mt-4 max-w-2xl leading-relaxed text-slate-600">No registered operator matches these filters.</p>
              : <div className="mt-6 grid gap-6 rounded-2xl border border-slate-200 bg-white p-8 lg:grid-cols-[1.4fr_1fr]">
                  <div><p className="coastal-eyebrow">Opening this season</p><h3 className="mt-3 font-serif text-2xl text-[#15313f]">Only checked boats, from the first listing.</h3><p className="mt-3 max-w-xl leading-relaxed text-slate-600">Every operator listed here sends their trade licence, and each boat its navigation certificate, insurance, safe manning document and captain’s licence, before it appears. Registration is open to UAE operators now.</p></div>
                  <div className="flex flex-col justify-center gap-3"><Link href={REGISTER_HREF} className="coastal-button">Register your boat</Link><Link href="/weekly-updates" className="rounded-xl border border-slate-300 px-6 py-3 text-center text-sm font-semibold text-[#15313f] hover:bg-slate-50">Get the weekly fishing update</Link></div>
                </div>)
            : <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {charters.map(c => <Link key={c.id} href={`/charters/${c.slug}`} className="coastal-card group">
                {c.photo_urls?.[0] && <div className="relative aspect-[16/9] overflow-hidden bg-slate-200"><img src={c.photo_urls[0]} alt={c.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /></div>}
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div><h3 className="font-serif text-2xl text-[#15313f] group-hover:text-teal-800">{c.name}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin size={14} />{c.location}</p></div>
                    {c.price_aed != null && <p className="shrink-0 text-right"><span className="block text-xs text-slate-600">From</span><span className="text-lg font-semibold text-[#15313f]">AED {c.price_aed.toLocaleString('en-AE')}</span></p>}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-700">{(c.target_species ?? []).join(' · ')}</p>
                  <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-4 text-sm text-slate-600">{c.duration && <span className="flex items-center gap-1.5"><Clock size={14} />{c.duration}</span>}{c.capacity && <span className="flex items-center gap-1.5"><Users size={14} />Up to {c.capacity}</span>}<span>{coastLabel(c.coast)}</span></p>
                </div>
              </Link>)}
            </div>}
        </section>

        <section className="border-t border-slate-200 py-12">
          <h2 className="coastal-heading">Before you book</h2>
          <dl className="mt-6 grid gap-x-12 gap-y-6 sm:grid-cols-2">{TIPS.map(([title, text]) => <div key={title}><dt className="font-semibold text-[#15313f]">{title}</dt><dd className="mt-1 leading-relaxed text-slate-600">{text}</dd></div>)}</dl>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-slate-200 bg-white p-8">
          <div><h2 className="font-serif text-2xl text-[#15313f]">Run a charter business?</h2><p className="mt-2 max-w-lg text-slate-600">Register to put your boat, your photos and your calendar in front of people planning a day on UAE water.</p></div>
          <Link href={REGISTER_HREF} className="coastal-button">Register your charter <ArrowRight size={16} /></Link>
        </section>
      </div>
    </div>
  );
}
