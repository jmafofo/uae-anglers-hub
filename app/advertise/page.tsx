import { publicMetadata } from '@/lib/seo';
import Link from 'next/link';
import {
  Building2,
  Globe,
  BadgeCheck,
  BarChart3,
  ShoppingBag,
  Trophy,
  MessageCircle,
  Mail,
  Anchor,
  ArrowRight,
} from 'lucide-react';
import { fishingSpots } from '@/lib/spots';
import { fishSpecies } from '@/lib/species';
import AdSlotsShowcase from '@/components/AdSlotsShowcase';

export const metadata = publicMetadata('/advertise', 'Advertise to UAE Anglers', 'Showcase your tackle, shop or fishing charter to anglers exploring UAE fishing spots, species and gear.');

const STATS = [
  { value: '7', label: 'Emirates to explore' },
  { value: String(fishingSpots.length), label: 'Fishing spot pages' },
  { value: String(fishSpecies.length), label: 'UAE fish species' },
  { value: 'UAE-wide', label: 'Coverage across all 7 emirates' },
];

const WHY_PARTNER = [
  {
    icon: Globe,
    title: 'SEO-first platform',
    desc: 'Every page is built for Google — your brand gets organic search exposure alongside ours.',
  },
  {
    icon: BadgeCheck,
    title: 'Trusted community',
    desc: 'Anglers trust brands that authentically support their community, not interrupt it.',
  },
  {
    icon: BarChart3,
    title: 'Real engagement',
    desc: 'Our audience is actively researching gear, planning trips and comparing products.',
  },
  {
    icon: ShoppingBag,
    title: 'In-market audience',
    desc: 'Reach anglers at the exact moment they are making purchase decisions.',
  },
  {
    icon: Trophy,
    title: 'Tournament alignment',
    desc: 'Align your brand with competitions and events that anglers care about.',
  },
  {
    icon: MessageCircle,
    title: 'Community-first',
    desc: 'Authentic engagement — not banner blindness. Be part of the conversation.',
  },
];

export default function PartnerPage() {
  return (
    <div className="min-h-screen pt-20 pb-24 px-4">
      {/* ── Hero ── */}
      <section className="max-w-4xl mx-auto text-center py-16">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-500/10 border border-teal-500/20 rounded-full px-3 py-1 mb-6">
          <Building2 className="w-3 h-3" /> Partnerships
        </span>
        <h1 className="text-4xl sm:text-5xl font-serif tracking-tight text-[#15313f] leading-tight mb-5">
          Partner with the UAE&apos;s <br className="hidden sm:block" />
          <span className="text-teal-800">Fishing Community</span>
        </h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-8">
          UAEAngler is where UAE anglers discover spots, track catches, research species and connect with fellow anglers.
          If your brand serves the fishing community, let&apos;s talk.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href="mailto:info@uaeangler.com?subject=Partnership Enquiry"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-bold px-6 py-3 rounded-xl transition-colors"
          >
            <Mail className="w-4 h-4" />
            Get in Touch
          </a>
          <a
            href="#why-partner"
            className="inline-flex items-center gap-2 border border-slate-300 hover:border-teal-500/40 text-slate-700 hover:text-[#15313f] font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            Learn More
          </a>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="max-w-4xl mx-auto mb-24">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {STATS.map(({ value, label }) => (
            <div key={label} className="rounded-xl bg-white border border-slate-200 p-5 text-center">
              <p className="text-2xl font-extrabold text-teal-800 mb-1">{value}</p>
              <p className="text-xs text-slate-600">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Why partner ── */}
      <section id="why-partner" className="max-w-4xl mx-auto mb-24">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-[#15313f] mb-3">Why Partner With Us?</h2>
          <p className="text-slate-600 max-w-xl mx-auto text-sm">
            We work with brands that genuinely care about the UAE fishing community.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {WHY_PARTNER.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-4 rounded-xl bg-white border border-slate-200 p-5">
              <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-teal-800" />
              </div>
              <div>
                <p className="font-semibold text-[#15313f] text-sm mb-1">{title}</p>
                <p className="text-xs text-slate-600">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Ad Placements / Media Kit ── */}
      <section className="max-w-5xl mx-auto mb-24">
        <AdSlotsShowcase />
      </section>

      {/* ── Contact CTA ── */}
      <section className="max-w-2xl mx-auto text-center mb-24">
        <div className="rounded-2xl bg-gradient-to-br from-teal-500/10 to-teal-50 border border-teal-500/20 p-10">
          <h2 className="text-2xl font-extrabold text-[#15313f] mb-3">Interested in partnering?</h2>
          <p className="text-slate-600 text-sm mb-6">
            For more details, contact us and we&apos;ll get back to you with partnership opportunities.
          </p>
          <a
            href="mailto:info@uaeangler.com?subject=Partnership Enquiry"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-bold px-7 py-3.5 rounded-xl transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Email info@uaeangler.com
          </a>
          <p className="text-xs text-slate-600 mt-4">We reply within 4 business hours.</p>
        </div>
      </section>

      {/* ── Charters ── */}
      <section id="charters" className="scroll-mt-20 max-w-4xl mx-auto mb-24">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-[#15313f] mb-3">Fishing Charters</h2>
          <p className="text-slate-600 max-w-xl mx-auto text-sm">
            Operating a fishing charter in the UAE? Register with us before your boat appears on UAEAngler.
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-8 flex flex-col sm:flex-row items-center gap-6">
          <div className="w-14 h-14 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0">
            <Anchor className="w-7 h-7 text-teal-800" />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h3 className="text-lg font-bold text-[#15313f] mb-1">Register your charter</h3>
            <p className="text-sm text-slate-600">
              Send us your trade licence, boat licence, home marina and prices. Once approved, your own page shows your boat, photos and calendar.
            </p>
          </div>
          <a
            href="mailto:info@uaeangler.com?subject=Register%20my%20fishing%20charter"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-semibold px-5 py-2.5 rounded-xl transition-colors shrink-0"
          >
            Register <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>

      {/* ── Internal links ── */}
      <div className="max-w-4xl mx-auto flex flex-wrap justify-center gap-4 text-sm">
        <Link href="/shop" className="text-slate-600 hover:text-teal-800 transition-colors">Gear Marketplace</Link>
        <Link href="/spots" className="text-slate-600 hover:text-teal-800 transition-colors">Fishing Spots</Link>
        <Link href="/tournaments" className="text-slate-600 hover:text-teal-800 transition-colors">Tournaments</Link>
        <Link href="/species" className="text-slate-600 hover:text-teal-800 transition-colors">Fish Species</Link>
        <Link href="/charters" className="text-slate-600 hover:text-teal-800 transition-colors">Charters</Link>
      </div>
    </div>
  );
}
