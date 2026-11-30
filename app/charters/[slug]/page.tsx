/* eslint-disable @next/next/no-img-element */
import type { Metadata } from 'next';
import Link from 'next/link';
import CharterCalendar from '@/components/commerce/CharterCalendar';
import SpotPhoto from '@/components/SpotPhoto';
import { charterHarbour } from '@/lib/charter-photo';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { publicMetadata, SITE_URL, jsonLd, breadcrumbs } from '@/lib/seo';
import { Anchor, MapPin, Clock, Users, Phone, ArrowLeft, Mail, Globe, Camera, Check } from 'lucide-react';

const COAST_COLOUR: Record<string, string> = {
  'Persian Gulf': 'bg-teal-500/10 text-teal-800 border-teal-500/20',
  'Gulf of Oman': 'bg-teal-500/10 text-teal-800 border-teal-500/20',
  Both: 'bg-teal-500/10 text-teal-800 border-teal-500/20',
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { data } = await supabase.from('charters').select('name, location').eq('slug', slug).maybeSingle();
  return data ? publicMetadata(`/charters/${encodeURIComponent(slug)}`, `${data.name} — Fishing Charter in ${data.location}`, `Explore ${data.name} in ${data.location}. View fishing trips, prices, boat details and operator contact information.`) : { title: 'Charter not found', robots: { index: false } };
}

export const revalidate = 300;

export default async function CharterDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: c } = await supabase
    .from('charters')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (!c) notFound();
  const photo = c.photo_urls?.[0] as string | undefined;
  const harbour = charterHarbour(c);

  return (
    <div className="min-h-screen pt-20 px-4 pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@context': 'https://schema.org', '@type': 'Service', name: c.name, serviceType: 'Fishing charter', url: `${SITE_URL}/charters/${encodeURIComponent(slug)}`, areaServed: c.location, provider: { '@type': 'Organization', name: c.name }, image: c.photo_urls?.length ? c.photo_urls : undefined }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs([{ name: 'UAEAngler', path: '/' }, { name: 'Fishing charters', path: '/charters' }, { name: c.name, path: `/charters/${slug}` }])) }} />
      <div className="max-w-3xl mx-auto">
        <Link href="/charters" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Charters
        </Link>

        <div className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {photo ? <div className="relative aspect-[21/9] bg-slate-200"><img src={photo} alt={c.name} className="absolute inset-0 h-full w-full object-cover" /></div> : harbour && <div className="relative aspect-[21/9] bg-slate-200"><SpotPhoto spot={harbour} priority sizes="768px" /><span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs text-slate-800">Location: {harbour.name}</span></div>}
          <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`text-xs px-2 py-0.5 rounded-full border ${COAST_COLOUR[c.coast] || COAST_COLOUR['Both']}`}>
                  {c.coast}
                </span>
              </div>
              <h1 className="text-2xl font-serif tracking-tight text-[#15313f]">{c.name}</h1>
              <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5" />
                {c.location}
                {c.emirate && `, ${c.emirate}`}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-slate-600 mb-0.5">From</p>
              <p className="text-2xl font-extrabold text-teal-800">AED {c.price_aed?.toLocaleString()}</p>
              <p className="text-xs text-slate-600">per trip</p>
            </div>
          </div>

          {/* Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            {[
              { icon: Clock, label: 'Duration', value: c.duration },
              { icon: Users, label: 'Capacity', value: c.capacity ? `Up to ${c.capacity}` : null },
              { icon: MapPin, label: 'Country', value: c.country },
              { icon: Camera, label: 'Type', value: (c.charter_type || []).join(', ') },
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
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">Target Species</p>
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
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">Highlights</p>
            <ul className="space-y-1.5">
              {(c.highlights || []).map((h: string) => (
                <li key={h} className="text-sm text-slate-600 flex items-start gap-2">
                  <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-teal-800" />
                  {h}
                </li>
              ))}
            </ul>
          </div>

          <CharterCalendar slug={slug} />

          {/* Contact */}
          <div className="flex flex-wrap gap-2">
            {c.contact_email && (
              <a
                href={`mailto:${c.contact_email}?subject=Charter Enquiry — ${c.name}`}
                className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                <Mail className="w-4 h-4" />
                Email Enquiry
              </a>
            )}
            {c.phone && (
              <a
                href={`tel:${c.phone}`}
                className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 border border-slate-200 text-[#15313f] font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                <Phone className="w-4 h-4" />
                {c.phone}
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
                Website
              </a>
            )}
            {!c.contact_email && !c.phone && (
              <a
                href={`mailto:info@uaeangler.com?subject=Charter Enquiry — ${c.name}`}
                className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                <Phone className="w-4 h-4" />
                Enquire via UAEAngler
              </a>
            )}
          </div>
        </div>

        </div>

        {/* Related charters */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-[#15313f] mb-4">More Charters</h2>
          <Link
            href="/charters"
            className="inline-flex items-center gap-2 text-teal-800 hover:text-teal-800 text-sm transition-colors"
          >
            <Anchor className="w-4 h-4" />
            Browse all charters
          </Link>
        </div>
      </div>
    </div>
  );
}
