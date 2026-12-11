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
import { getT } from '@/lib/i18n/server';

export const metadata = publicMetadata('/advertise', 'Advertise to UAE Anglers', 'Showcase your tackle, shop or fishing charter to anglers exploring UAE fishing spots, species and gear.');

const STATS = [
  { value: '7', label: 'advertise.stat_emirates' },
  { value: String(fishingSpots.length), label: 'advertise.stat_spots' },
  { value: String(fishSpecies.length), label: 'advertise.stat_species' },
  { value: 'advertise.stat_wide_value', label: 'advertise.stat_wide' },
];

const WHY_PARTNER = [
  {
    icon: Globe,
    title: 'advertise.why_seo_title',
    desc: 'advertise.why_seo_text',
  },
  {
    icon: BadgeCheck,
    title: 'advertise.why_trust_title',
    desc: 'advertise.why_trust_text',
  },
  {
    icon: BarChart3,
    title: 'advertise.why_engagement_title',
    desc: 'advertise.why_engagement_text',
  },
  {
    icon: ShoppingBag,
    title: 'advertise.why_market_title',
    desc: 'advertise.why_market_text',
  },
  {
    icon: Trophy,
    title: 'advertise.why_tournament_title',
    desc: 'advertise.why_tournament_text',
  },
  {
    icon: MessageCircle,
    title: 'advertise.why_community_title',
    desc: 'advertise.why_community_text',
  },
];

export default async function PartnerPage() {
  const { t, dir } = await getT();
  return (
    <div dir={dir} className="min-h-screen pt-20 pb-24 px-4">
      {/* ── Hero ── */}
      <section className="max-w-4xl mx-auto text-center py-16">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-500/10 border border-teal-500/20 rounded-full px-3 py-1 mb-6">
          <Building2 className="w-3 h-3" /> {t('advertise.badge')}
        </span>
        <h1 className="text-4xl sm:text-5xl font-serif tracking-tight text-[#15313f] leading-tight mb-5">
          {t('advertise.title_1')} <br className="hidden sm:block" />
          <span className="text-teal-800">{t('advertise.title_2')}</span>
        </h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-8">
{t('advertise.intro')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href="mailto:info@uaeangler.com?subject=Partnership Enquiry"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-bold px-6 py-3 rounded-xl transition-colors"
          >
            <Mail className="w-4 h-4" />
            {t('advertise.get_in_touch')}
          </a>
          <a
            href="#why-partner"
            className="inline-flex items-center gap-2 border border-slate-300 hover:border-teal-500/40 text-slate-700 hover:text-[#15313f] font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            {t('advertise.learn_more')}
          </a>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="max-w-4xl mx-auto mb-24">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {STATS.map(({ value, label }) => (
            <div key={label} className="rounded-xl bg-white border border-slate-200 p-5 text-center">
              <p className="text-2xl font-extrabold text-teal-800 mb-1">{value.startsWith('advertise.') ? t(value) : value}</p>
              <p className="text-xs text-slate-600">{t(label)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Why partner ── */}
      <section id="why-partner" className="max-w-4xl mx-auto mb-24">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-[#15313f] mb-3">{t('advertise.why_title')}</h2>
          <p className="text-slate-600 max-w-xl mx-auto text-sm">
{t('advertise.why_intro')}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {WHY_PARTNER.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-4 rounded-xl bg-white border border-slate-200 p-5">
              <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-teal-800" />
              </div>
              <div>
                <p className="font-semibold text-[#15313f] text-sm mb-1">{t(title)}</p>
                <p className="text-xs text-slate-600">{t(desc)}</p>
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
          <h2 className="text-2xl font-extrabold text-[#15313f] mb-3">{t('advertise.cta_title')}</h2>
          <p className="text-slate-600 text-sm mb-6">
{t('advertise.cta_text')}
          </p>
          <a
            href="mailto:info@uaeangler.com?subject=Partnership Enquiry"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-bold px-7 py-3.5 rounded-xl transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            {t('advertise.cta_email', { email: 'info@uaeangler.com' })}
          </a>
          <p className="text-xs text-slate-600 mt-4">{t('advertise.cta_reply')}</p>
        </div>
      </section>

      {/* ── Charters ── */}
      <section id="charters" className="scroll-mt-20 max-w-4xl mx-auto mb-24">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-[#15313f] mb-3">{t('advertise.charters_title')}</h2>
          <p className="text-slate-600 max-w-xl mx-auto text-sm">
{t('advertise.charters_intro')}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-8 flex flex-col sm:flex-row items-center gap-6">
          <div className="w-14 h-14 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0">
            <Anchor className="w-7 h-7 text-teal-800" />
          </div>
          <div className="flex-1 text-center sm:text-start">
            <h3 className="text-lg font-bold text-[#15313f] mb-1">{t('advertise.charters_register_title')}</h3>
            <p className="text-sm text-slate-600">
{t('advertise.charters_register_text')}
            </p>
          </div>
          <a
            href="/operator"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white font-semibold px-5 py-2.5 rounded-xl transition-colors shrink-0"
          >
            {t('advertise.register')} <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </a>
        </div>
      </section>

      {/* ── Internal links ── */}
      <div className="max-w-4xl mx-auto flex flex-wrap justify-center gap-4 text-sm">
        <Link href="/shop" className="text-slate-600 hover:text-teal-800 transition-colors">{t('advertise.link_shop')}</Link>
        <Link href="/spots" className="text-slate-600 hover:text-teal-800 transition-colors">{t('advertise.link_spots')}</Link>
        <Link href="/tournaments" className="text-slate-600 hover:text-teal-800 transition-colors">{t('advertise.link_tournaments')}</Link>
        <Link href="/species" className="text-slate-600 hover:text-teal-800 transition-colors">{t('advertise.link_species')}</Link>
        <Link href="/charters" className="text-slate-600 hover:text-teal-800 transition-colors">{t('advertise.link_charters')}</Link>
      </div>
    </div>
  );
}
