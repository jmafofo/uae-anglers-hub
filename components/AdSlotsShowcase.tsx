'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LayoutTemplate, ArrowRight, CheckCircle2, XCircle, Loader2, Mail, ExternalLink, Monitor, MessageSquare, MapPin, Lightbulb } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

interface AdSlot {
  id: string;
  position: string;
  label: string;
  description: string;
  slot_type: string;
  width_px: number;
  height_px: number;
  base_price_per_day: number;
  is_active: boolean;
  has_active_bid: boolean;
}

const positionIcons: Record<string, React.ReactNode> = {
  home_top_marquee: <Lightbulb className="w-5 h-5" />,
  home_left_sidebar: <Monitor className="w-5 h-5" />,
  home_right_sidebar: <Monitor className="w-5 h-5" />,
  community_sidebar: <MessageSquare className="w-5 h-5" />,
  spots_sidebar: <MapPin className="w-5 h-5" />,
};

function formatPrice(aed: number) {
  return new Intl.NumberFormat('en-AE', {
    style: 'currency',
    currency: 'AED',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(aed);
}

export default function AdSlotsShowcase() {
  const [slots, setSlots] = useState<AdSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuth, setIsAuth] = useState(false);
  const { t } = useT();

  useEffect(() => {
    loadSlots();
    checkAuth();
  }, []);

  async function checkAuth() {
    const { data: { session } } = await getSupabase().auth.getSession();
    setIsAuth(!!session);
  }

  async function loadSlots() {
    setLoading(true);
    try {
      const res = await fetch('/api/banner-slots');
      if (res.ok) {
        const data = await res.json();
        setSlots(data.slots ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <Loader2 className="w-6 h-6 text-teal-800 animate-spin mx-auto" />
        <p className="text-slate-600 text-sm mt-2">{t('ads.loading_slots')}</p>
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="text-center py-12 text-slate-600">
        <p>{t('ads.no_slots')}</p>
        <a
          href="mailto:info@uaeangler.com?subject=Ad Placement Enquiry"
          className="inline-flex items-center gap-2 text-teal-800 hover:text-teal-800 text-sm mt-3"
        >
          <Mail className="w-4 h-4" /> {t('ads.custom')}
        </a>
      </div>
    );
  }

  const availableCount = slots.filter((s) => !s.has_active_bid).length;

  return (
    <div>
      {/* Header */}
      <div className="text-center mb-10">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-500/10 border border-teal-500/20 rounded-full px-3 py-1 mb-4">
          <LayoutTemplate className="w-3 h-3" /> {t('ads.media_kit')}
        </span>
        <h2 className="text-3xl font-extrabold text-[#15313f] mb-3">{t('ads.placements_title')}</h2>
        <p className="text-slate-600 max-w-xl mx-auto text-sm">
{t('ads.placements_intro')}
        </p>
        <p className="text-xs text-slate-600 mt-2">
          {t('ads.available_count', { n: availableCount, total: slots.length })}
        </p>
      </div>

      {/* Slots grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
        {slots.map((slot) => (
          <SlotCard key={slot.id} slot={slot} isAuth={isAuth} />
        ))}
      </div>

      {/* How it works */}
      <div className="max-w-2xl mx-auto rounded-2xl bg-white border border-slate-200 p-6">
        <h3 className="text-sm font-semibold text-[#15313f] mb-4">{t('ads.how_title')}</h3>
        <ol className="space-y-3">
          {[
            t('ads.how_1'),
            t('ads.how_2'),
            t('ads.how_3'),
            t('ads.how_4'),
          ].map((step, i) => (
            <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
              <span className="w-5 h-5 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-[10px] font-bold text-teal-800 shrink-0 mt-0.5">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function SlotCard({ slot, isAuth }: { slot: AdSlot; isAuth: boolean }) {
  const [showInquire, setShowInquire] = useState(false);
  const { t } = useT();
  const mailtoSubject = encodeURIComponent(`Ad Placement Enquiry: ${slot.label}`);
  const mailtoBody = encodeURIComponent(
    `Hi UAEAngler team,\n\nI'm interested in bidding for the following ad placement:\n\n` +
    `Slot: ${slot.label}\n` +
    `Position: ${slot.position}\n` +
    `Size: ${slot.width_px}×${slot.height_px}px\n` +
    `Rate: ${formatPrice(slot.base_price_per_day)}/day\n\n` +
    `Please send me more details on how to proceed.\n\n` +
    `Business Name: \n` +
    `Contact Email: \n` +
    `Desired Duration: \n`
  );

  return (
    <>
      <div
        className={`relative rounded-xl border p-5 transition-all ${
          slot.has_active_bid
            ? 'bg-white border-slate-200 opacity-60'
            : 'bg-white border-slate-200 hover:border-teal-500/30'
        }`}
      >
        {/* Availability badge */}
        <div className="absolute top-3 end-3">
          {slot.has_active_bid ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-500/10 border border-amber-500/20 rounded-full px-2 py-0.5">
              <XCircle className="w-3 h-3" /> {t('ads.booked')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-800 bg-teal-500/10 border border-teal-500/20 rounded-full px-2 py-0.5">
              <CheckCircle2 className="w-3 h-3" /> {t('ads.available')}
            </span>
          )}
        </div>

        {/* Icon + Label */}
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800">
            {positionIcons[slot.position] ?? <LayoutTemplate className="w-5 h-5" />}
          </div>
          <div>
            <p className="text-sm font-bold text-[#15313f]">{slot.label}</p>
            <p className="text-[10px] text-slate-600 uppercase tracking-wider">{slot.slot_type}</p>
          </div>
        </div>

        {/* Description */}
        <p className="text-xs text-slate-600 mb-4 leading-relaxed">{slot.description}</p>

        {/* Specs */}
        <div className="flex items-center gap-3 mb-4 text-xs">
          <span className="px-2 py-1 rounded-md bg-white text-slate-600 border border-slate-200">
            {slot.width_px}×{slot.height_px}px
          </span>
          <span className="px-2 py-1 rounded-md bg-white text-slate-600 border border-slate-200">
            {slot.slot_type === 'marquee' ? t('ads.kind_text') : t('ads.kind_image')}
          </span>
        </div>

        {/* Price */}
        <div className="flex items-baseline gap-1 mb-4">
          <span className="text-xl font-extrabold text-teal-800">
            {formatPrice(slot.base_price_per_day)}
          </span>
          <span className="text-xs text-slate-600">{t('ads.per_day')}</span>
        </div>

        {/* CTA */}
        {slot.has_active_bid ? (
          <button
            disabled
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white text-slate-600 text-sm font-semibold cursor-not-allowed"
          >
            {t('ads.currently_booked')}
          </button>
        ) : isAuth ? (
          <Link
            href={`/advertise/bid?slot=${slot.id}`}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold transition-colors"
          >
            {t('ads.bid')} <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </Link>
        ) : (
          <button
            onClick={() => setShowInquire(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 hover:border-teal-500/30 text-[#15313f] text-sm font-semibold transition-colors"
          >
            {t('ads.inquire')} <ExternalLink className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Inquire modal */}
      {showInquire && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowInquire(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#15313f] mb-2">{slot.label}</h3>
            <p className="text-sm text-slate-600 mb-5">
{t('ads.inquire_text')}
            </p>
            <div className="space-y-2">
              <a
                href={`mailto:info@uaeangler.com?subject=${mailtoSubject}&body=${mailtoBody}`}
                className="flex items-center justify-center gap-2 w-full bg-[#23675e] hover:bg-[#174e47] text-white font-semibold py-2.5 rounded-xl transition-colors"
              >
                <Mail className="w-4 h-4" /> {t('ads.email_us')}
              </a>
              <Link
                href="/login?next=/advertise"
                className="flex items-center justify-center gap-2 w-full bg-white hover:bg-slate-100 border border-slate-200 text-[#15313f] text-sm font-medium py-2.5 rounded-xl transition-colors"
              >
                {t('ads.sign_in_bid')}
              </Link>
            </div>
            <button
              onClick={() => setShowInquire(false)}
              className="mt-4 w-full text-xs text-slate-600 hover:text-slate-600 transition-colors"
            >
              {t('ads.cancel')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
