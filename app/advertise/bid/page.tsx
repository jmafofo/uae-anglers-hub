'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Loader2,
  ArrowLeft,
  AlertCircle,
  ImageIcon,
  Type,
  Globe,
  CalendarDays,
  Building2,
  Mail,
  CreditCard,
} from 'lucide-react';
import { getSupabase, getAuthHeaders } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

interface Slot {
  id: string;
  position: string;
  label: string;
  description: string;
  slot_type: string;
  width_px: number;
  height_px: number;
  base_price_per_day: number;
}

function formatPrice(aed: number) {
  return new Intl.NumberFormat('en-AE', {
    style: 'currency',
    currency: 'AED',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(aed);
}

function BidFormContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t } = useT();
  const slotId = searchParams.get('slot');

  const [slot, setSlot] = useState<Slot | null>(null);
  const [loadingSlot, setLoadingSlot] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    business_name: '',
    business_email: '',
    image_url: '',
    marquee_text: '',
    target_url: '',
    duration_days: 7,
  });

  useEffect(() => {
    async function load() {
      if (!slotId) { setLoadingSlot(false); return; }
      try {
        const res = await fetch('/api/banner-slots');
        if (res.ok) {
          const data = await res.json();
          const found = (data.slots ?? []).find((s: Slot) => s.id === slotId);
          if (found) setSlot(found);
        }
      } catch {
        // ignore
      } finally {
        setLoadingSlot(false);
      }
    }
    load();

    // Pre-fill email from profile
    getSupabase().auth.getUser().then(({ data: { user } }) => {
      if (user?.email) {
        setForm((f) => ({ ...f, business_email: user.email! }));
      }
    });
  }, [slotId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      // Step 1: Create draft bid
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' };
      const bidRes = await fetch('/api/banner-bids', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          slot_id: slotId,
          business_name: form.business_name,
          business_email: form.business_email,
          image_url: form.image_url,
          marquee_text: form.marquee_text,
          target_url: form.target_url,
          duration_days: form.duration_days,
        }),
      });

      const bidData = await bidRes.json().catch(() => ({}));
      if (!bidRes.ok) {
        setError(bidData.error || t('ads.err_bid'));
        setSubmitting(false);
        return;
      }

      // Step 2: Create Stripe checkout
      const checkoutRes = await fetch('/api/banner-bids/checkout', {
        method: 'POST',
        headers,
        body: JSON.stringify({ bid_id: bidData.bid.id }),
      });

      const checkoutData = await checkoutRes.json().catch(() => ({}));
      if (!checkoutRes.ok) {
        setError(checkoutData.error || t('ads.err_checkout'));
        setSubmitting(false);
        return;
      }

      // Redirect to Stripe
      window.location.href = checkoutData.url;
    } catch {
      setError(t('ads.err_generic'));
      setSubmitting(false);
    }
  }

  const total = slot ? slot.base_price_per_day * form.duration_days : 0;
  const isImageSlot = slot && slot.slot_type !== 'marquee';
  const isTextSlot = slot && slot.slot_type === 'marquee';

  if (loadingSlot) {
    return (
      <div className="text-center py-20">
        <Loader2 className="w-6 h-6 text-teal-800 animate-spin mx-auto" />
      </div>
    );
  }

  if (!slot) {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-10 h-10 text-red-700 mx-auto mb-3" />
        <h1 className="text-xl font-serif tracking-tight text-[#15313f] mb-2">{t('ads.slot_not_found')}</h1>
        <p className="text-slate-600 text-sm mb-4">{t('ads.slot_not_found_text')}</p>
        <Link href="/advertise" className="text-teal-800 hover:text-teal-800 text-sm font-semibold">
          <span className="inline-block rtl:rotate-180">←</span> {t('ads.back_advertising')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <Link
        href="/advertise"
        className="inline-flex items-center gap-1 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('ads.back')}
      </Link>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 mb-6">
        <h1 className="text-xl font-serif tracking-tight text-[#15313f] mb-1">{t('ads.bid_on', { slot: slot.label })}</h1>
        <p className="text-sm text-slate-600 mb-4">{slot.description}</p>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-1 rounded-md bg-white text-slate-600 border border-slate-200">
            {slot.width_px}×{slot.height_px}px
          </span>
          <span className="px-2 py-1 rounded-md bg-white text-teal-800 border border-teal-500/20">
            {t('ads.price_per_day', { price: formatPrice(slot.base_price_per_day) })}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={t('ads.field_business_name')} icon={<Building2 className="w-4 h-4" />} required>
          <input
            type="text"
            required
            value={form.business_name}
            onChange={(e) => setForm({ ...form, business_name: e.target.value })}
            placeholder={t('ads.business_placeholder')}
            className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-2.5 text-[#15313f] outline-none text-sm"
          />
        </Field>

        <Field label={t('ads.field_business_email')} icon={<Mail className="w-4 h-4" />} required>
          <input
            type="email"
            required
            value={form.business_email}
            onChange={(e) => setForm({ ...form, business_email: e.target.value })}
            placeholder="contact@yourbusiness.com"
            dir="ltr"
            className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-2.5 text-[#15313f] outline-none text-sm"
          />
        </Field>

        {isImageSlot && (
          <Field label={t('ads.field_image_url')} icon={<ImageIcon className="w-4 h-4" />} required>
            <input
              type="url"
              required
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              placeholder="https://your-site.com/banner.jpg"
            dir="ltr"
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-2.5 text-[#15313f] outline-none text-sm"
            />
            <p className="text-[10px] text-slate-600 mt-1">
              {t('ads.image_size', { size: `${slot.width_px}×${slot.height_px}px` })}
            </p>
          </Field>
        )}

        {isTextSlot && (
          <Field label={t('ads.field_marquee_text')} icon={<Type className="w-4 h-4" />} required>
            <input
              type="text"
              required
              maxLength={120}
              value={form.marquee_text}
              onChange={(e) => setForm({ ...form, marquee_text: e.target.value })}
              placeholder={t('ads.marquee_placeholder')}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-2.5 text-[#15313f] outline-none text-sm"
            />
          </Field>
        )}

        <Field label={t('ads.field_target_url')} icon={<Globe className="w-4 h-4" />} required>
          <input
            type="url"
            required
            value={form.target_url}
            onChange={(e) => setForm({ ...form, target_url: e.target.value })}
            placeholder="https://your-site.com/landing-page"
            dir="ltr"
            className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-2.5 text-[#15313f] outline-none text-sm"
          />
        </Field>

        <Field label={t('ads.field_duration')} icon={<CalendarDays className="w-4 h-4" />} required>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={90}
              value={form.duration_days}
              onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })}
              className="flex-1 accent-teal-800"
            />
            <span className="text-sm text-[#15313f] font-semibold min-w-16 text-end">
              {form.duration_days === 1 ? t('ads.one_day') : t('ads.n_days', { n: form.duration_days })}
            </span>
          </div>
        </Field>

        {/* Total */}
        <div className="rounded-xl bg-teal-500/5 border border-teal-500/15 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-600">{t('ads.total')}</span>
            <span className="text-xl font-extrabold text-teal-800">{formatPrice(total)}</span>
          </div>
          <p className="text-[10px] text-slate-600 mt-1">
{t('ads.payment_note')}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 text-white font-bold py-3 rounded-xl transition-colors"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CreditCard className="w-4 h-4" />
          )}
          {submitting ? t('ads.processing') : t('ads.proceed')}
        </button>
      </form>
    </div>
  );
}

function Field({
  label,
  icon,
  required,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm text-slate-700 mb-1.5">
        <span className="text-slate-600">{icon}</span>
        {label}
        {required && <span className="text-red-700">*</span>}
      </label>
      {children}
    </div>
  );
}

export default function BidPage() {
  const { dir } = useT();
  return (
    <div dir={dir} className="min-h-screen pt-20 pb-24 px-4">
      <Suspense
        fallback={
          <div className="text-center py-20">
            <Loader2 className="w-6 h-6 text-teal-800 animate-spin mx-auto" />
          </div>
        }
      >
        <BidFormContent />
      </Suspense>
    </div>
  );
}
