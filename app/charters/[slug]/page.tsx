/* eslint-disable @next/next/no-img-element */
import { localizeMarina } from '@/lib/i18n/content';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import CharterRequest from '@/components/commerce/CharterRequest';
import { bookingsOpen } from '@/lib/charter-bookings';
import { depositSplit } from '@/lib/charter-portal';
import Image from 'next/image';
import { marinaBySlug, REGISTER_HREF, type Marina } from '@/lib/marinas';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { publicMetadata, SITE_URL, jsonLd, breadcrumbs } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import { vocab } from '@/lib/i18n/vocab';
import { intlLocale } from '@/lib/i18n/config';
import { Anchor, MapPin, Clock, Users, Phone, ArrowLeft, Mail, Globe, Camera, Check } from 'lucide-react';

const COAST_COLOUR: Record<string, string> = {
  'Persian Gulf': 'bg-teal-500/10 text-teal-800 border-teal-500/20',
  'Gulf of Oman': 'bg-teal-500/10 text-teal-800 border-teal-500/20',
  Both: 'bg-teal-500/10 text-teal-800 border-teal-500/20',
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const marina = marinaBySlug(slug);
  if (marina) return publicMetadata(`/charters/${slug}`, `Charter fishing from ${marina.name}`, `What boats from ${marina.name}, ${marina.emirate} fish for, with photos of the harbour and what to ask before you book.`);
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { data } = await supabase.from('charters').select('name, location').eq('slug', slug).eq('status', 'published').maybeSingle();
  return data ? publicMetadata(`/charters/${encodeURIComponent(slug)}`, `${data.name} — Fishing Charter in ${data.location}`, `Explore ${data.name} in ${data.location}. View fishing trips, prices, boat details and operator contact information.`) : { title: 'Charter not found', robots: { index: false } };
}

export const revalidate = 300;

async function MarinaPage({ m: raw }: { m: Marina }) {
  const { t, dir, locale } = await getT();
  const m = await localizeMarina(raw, locale);
  return (
    <div dir={dir} className="min-h-screen px-4 pb-16 pt-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs([{ name: 'UAEAngler', path: '/' }, { name: 'Fishing charters', path: '/charters' }, { name: m.name, path: `/charters/${m.slug}` }])) }} />
      <div className="mx-auto max-w-3xl">
        <Link href="/charters" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#15313f]"><ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t('charter.back')}</Link>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="relative aspect-[16/9] bg-slate-200"><Image src={m.photo} alt={m.alt} fill priority sizes="(max-width:800px) 100vw, 768px" className="object-cover" /><Link href="/species/photo-credits" className="absolute bottom-3 end-3 rounded-full bg-white/95 px-3 py-1 text-xs text-slate-800" title={t('charter.photo_credits')}>{m.caption}</Link></div>
          <div className="p-6 sm:p-8">
            <p className="coastal-eyebrow">{vocab(t, 'coast', m.coast)}</p>
            <h1 className="mt-2 font-serif text-3xl text-[#15313f]">{t('charter.from_marina', { name: m.name })}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-slate-600"><MapPin size={15} />{m.emirate}</p>
            <dl className="mt-6 grid gap-6 border-t border-slate-100 pt-6 sm:grid-cols-2">
              <div><dt className="font-semibold text-[#15313f]">{t('charter.fish_targeted')}</dt><dd className="mt-1 leading-relaxed text-slate-700">{m.fish.join(' · ')}</dd></div>
              <div><dt className="font-semibold text-[#15313f]">{t('charter.style')}</dt><dd className="mt-1 leading-relaxed text-slate-700">{m.styles}</dd></div>
            </dl>
            <div className="mt-8 rounded-xl bg-[#f1f6f5] p-6">
              <h2 className="font-serif text-xl text-[#15313f]">{t('charter.no_operator')}</h2>
              <p className="mt-2 leading-relaxed text-slate-600">{t('charter.no_operator_text', { name: m.name })}</p>
              <Link href={REGISTER_HREF} className="coastal-button mt-4">{t('charters.register')}</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function CharterDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const marina = marinaBySlug(slug);
  if (marina) return <MarinaPage m={marina} />;
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: c } = await supabase
    .from('charters')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (!c) notFound();
  const { t, dir, locale } = await getT();
  const { data: trips } = await getSupabaseAdmin().from('charter_trips').select('id,name,hours,start_time,price_fils,max_guests,included').eq('charter_id', c.id).eq('is_active', true).order('price_fils');
  const { data: reviews } = await getSupabaseAdmin().from('charter_reviews').select('id,rating,body,reply,created_at').eq('charter_id', c.id).eq('hidden', false).order('created_at', { ascending: false }).limit(100);
  const aed = (f: number) => `AED ${(f / 100).toLocaleString('en-AE')}`;
  const photo = c.photo_urls?.[0] as string | undefined;

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@context': 'https://schema.org', '@type': 'Service', name: c.name, serviceType: 'Fishing charter', url: `${SITE_URL}/charters/${encodeURIComponent(slug)}`, areaServed: c.location, provider: { '@type': 'Organization', name: c.name }, image: c.photo_urls?.length ? c.photo_urls : undefined }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs([{ name: 'UAEAngler', path: '/' }, { name: 'Fishing charters', path: '/charters' }, { name: c.name, path: `/charters/${slug}` }])) }} />
      <div className="max-w-3xl mx-auto">
        <Link href="/charters" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('charter.back')}
        </Link>

        <div className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {photo ? <div className="relative aspect-[21/9] bg-slate-200"><img src={photo} alt={c.name} className="absolute inset-0 h-full w-full object-cover" /></div> : null}
          <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`text-xs px-2 py-0.5 rounded-full border ${COAST_COLOUR[c.coast] || COAST_COLOUR['Both']}`}>
                  {vocab(t, 'coast', c.coast)}
                </span>
              </div>
              <h1 className="text-2xl font-serif tracking-tight text-[#15313f]">{c.name}</h1>
              <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5" />
                {c.location}
                {c.emirate && `, ${c.emirate}`}
              </p>
            </div>
            <div className="text-end shrink-0">
              <p className="text-xs text-slate-600 mb-0.5">{t('charters.from')}</p>
              <p className="text-2xl font-extrabold text-teal-800">AED {(c.price_aed ?? 0).toLocaleString('en-AE')}</p>
              <p className="text-xs text-slate-600">{t('charter.per_trip')}</p>
            </div>
          </div>

          {/* Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            {[
              { icon: Clock, label: t('charter.duration'), value: c.duration },
              { icon: Users, label: t('charter.capacity'), value: c.capacity ? t('charters.up_to', { n: c.capacity }) : null },
              { icon: MapPin, label: t('charter.country'), value: c.country },
              { icon: Camera, label: t('charter.type'), value: (c.charter_type || []).join(', ') },
            ].map(({ icon: Icon, label, value }) =>
              value ? (
                <div key={label} className="p-3 rounded-lg bg-white border border-slate-200">
                  <Icon className="w-4 h-4 text-teal-800 mb-1.5" />
                  <p className="text-xs text-slate-600">{label}</p>
                  <p className="text-sm text-[#15313f] font-medium">{value}</p>
                </div>
              ) : null
            )}
          </div>

          {/* Target Species */}
          <div className="mb-5">
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">{t('charters.target_species')}</p>
            <div className="flex flex-wrap gap-1.5">
              {(c.target_species || []).map((s: string) => (
                <span key={s} className="text-xs text-teal-800 bg-teal-500/10 border border-teal-500/20 px-2.5 py-1 rounded-full flex items-center gap-1">
                  {s}
                </span>
              ))}
            </div>
          </div>

          {/* Highlights */}
          <div className="mb-5">
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">{t('charter.highlights')}</p>
            <ul className="space-y-1.5">
              {(c.highlights || []).map((h: string) => (
                <li key={h} className="text-sm text-slate-600 flex items-start gap-2">
                  <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-teal-800" />
                  {h}
                </li>
              ))}
            </ul>
          </div>

          {c.description && <p className="mb-6 whitespace-pre-line leading-relaxed text-slate-700">{c.description}</p>}
          <section className="mb-6" aria-label={t('charter.trips')}>
            <h2 className="font-serif text-2xl text-[#15313f]">{t('charter.trips')}</h2>
            <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">{(trips ?? []).map(trip => { const d = depositSplit(trip.price_fils, c.deposit_percent); return <li key={trip.id} className="flex flex-wrap justify-between gap-3 py-4">
              <div><h3 className="font-semibold text-[#15313f]">{trip.name}</h3><p className="text-sm text-slate-600">{t('charter.trip_line', { hours: Number(trip.hours), time: trip.start_time.slice(0, 5), n: trip.max_guests })}</p>{trip.included && <p className="mt-1 text-sm text-slate-700">{t('charter.included', { what: trip.included })}</p>}</div>
              <div className="text-end"><p className="font-semibold text-[#15313f]">{aed(trip.price_fils)}</p><p className="text-sm text-slate-600">{t('charter.deposit', { amount: aed(d.deposit) })}{d.onTheDay > 0 && <>, {t('charter.on_the_day', { amount: aed(d.onTheDay) })}</>}</p></div>
            </li>; })}</ul>
            <p className="mt-3 text-sm text-slate-600">{t('charter.meeting_point', { place: c.meeting_point })} {!bookingsOpen() && <>{t('charter.cancellation')} {t('charter.not_open')}</>}</p>
          </section>
          <CharterRequest slug={slug} trips={trips ?? []} depositPercent={c.deposit_percent} instant={c.instant_book} />
          {reviews && reviews.length > 0 && <section className="mb-6" aria-label={t('charter.reviews')}><h2 className="font-serif text-2xl text-[#15313f]">{t('charter.reviews')}</h2><p className="mt-1 text-slate-700">{t(reviews.length === 1 ? 'charter.rating_one' : 'charter.rating_many', { score: (reviews.reduce((n, r) => n + r.rating, 0) / reviews.length).toFixed(1), n: reviews.length })}</p>
            <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">{reviews.map(r => <li key={r.id} className="py-4"><p className="font-semibold text-[#15313f]">{t('charter.out_of_5', { n: r.rating })} <span className="text-sm font-normal text-slate-600">{new Date(r.created_at).toLocaleDateString(intlLocale(locale), { month: 'long', year: 'numeric' })}</span></p><p className="mt-1 whitespace-pre-line text-slate-700">{r.body}</p>{r.reply && <p className="mt-2 border-s-2 border-teal-700 ps-3 text-slate-700"><strong>{t('charter.operator')}</strong> {r.reply}</p>}</li>)}</ul></section>}


          {/* Contact */}
          <div className="flex flex-wrap gap-2">
            {c.contact_email && (
              <a
                href={`mailto:${c.contact_email}?subject=Charter Enquiry — ${c.name}`}
                className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                <Mail className="w-4 h-4" />
                {t('charter.email_enquiry')}
              </a>
            )}
            {c.phone && (
              <a
                href={`tel:${c.phone}`}
                className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 border border-slate-200 text-[#15313f] font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span dir="ltr">{c.phone}</span>
              </a>
            )}
            {c.website && (
              <a
                href={c.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 border border-slate-200 text-[#15313f] font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                <Globe className="w-4 h-4" />
                {t('charter.website')}
              </a>
            )}
            {!c.contact_email && !c.phone && (
              <a
                href={`mailto:info@uaeangler.com?subject=Charter Enquiry — ${c.name}`}
                className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                <Phone className="w-4 h-4" />
                {t('charter.enquire')}
              </a>
            )}
          </div>
        </div>

        </div>

        {/* Related charters */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-[#15313f] mb-4">{t('charter.more')}</h2>
          <Link
            href="/charters"
            className="inline-flex items-center gap-2 text-teal-800 hover:text-teal-800 text-sm transition-colors"
          >
            <Anchor className="w-4 h-4" />
            {t('charter.browse_all')}
          </Link>
        </div>
      </div>
    </div>
  );
}
