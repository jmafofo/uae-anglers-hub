'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Upload, X, AlertTriangle, ShoppingBag, Info } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { emirates } from '@/lib/spots';
import { cleanBrand } from '@/lib/shop';
import { GEAR_COMMISSION_BPS, percent } from '@/lib/commerce';
import { useT } from '@/components/I18nProvider';
import { categoryLabel, conditionLabel } from '@/lib/i18n/shop';
import { rich } from '@/lib/i18n/rich';

const CATEGORIES = ['Rod', 'Reel', 'Lure', 'Accessories', 'Boat', 'Other'];
// Suggestions only, to keep spelling consistent; sellers can type any brand.
const BRANDS = ['Abu Garcia', 'Berkley', 'Daiwa', 'Garmin', 'Major Craft', 'Mustad', 'Okuma', 'Owner', 'Penn', 'Rapala', 'Savage Gear', 'Shimano', 'Yo-Zuri'];
const CONDITIONS = [{ value: 'new', label: 'New' }, { value: 'like_new', label: 'Like New' }, { value: 'good', label: 'Good' }, { value: 'fair', label: 'Fair' }];

type SlotStatus = 'loading' | 'ok' | 'full';

interface SlotInfo {
  included: number;
  extra: number;
  used: number;
  available: number;
}

export default function CreateListingPage() {
  const router = useRouter();
  const { t, dir } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [slotStatus, setSlotStatus] = useState<SlotStatus>('loading');
  const [slotInfo, setSlotInfo] = useState<SlotInfo | null>(null);
  const [form, setForm] = useState({
    title: '', brand: '', description: '', category: 'Rod', condition: 'good',
    price: '', listing_type: 'fixed', emirate: '', contact_whatsapp: '', contact_email: '',
  });

  useEffect(() => {
    getSupabase().auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { router.push('/login?next=/shop/create'); return; }
      setUserId(user.id);

      // Check listing slot availability (graceful — columns may not exist before migration)
      const { data: profile } = await getSupabase()
        .from('profiles')
        .select('listing_slots_included, listing_slots_extra, listing_slots_used, subscription_tier')
        .eq('id', user.id)
        .single();

      if (!profile || profile.listing_slots_included == null) {
        // Migration not yet run — allow posting (no enforcement yet)
        setSlotStatus('ok');
        return;
      }

      const included = profile.listing_slots_included ?? 5;
      const extra = profile.listing_slots_extra ?? 0;
      const used = profile.listing_slots_used ?? 0;
      // Business tier (999999 included) = unlimited
      const available = included >= 999999 ? Infinity : included + extra - used;

      setSlotInfo({ included, extra, used, available: Math.max(0, available) });
      setSlotStatus(available <= 0 ? 'full' : 'ok');
    });
  }, [router]);

  function handlePhotos(e: React.ChangeEvent<HTMLInputElement>) {
    // Append to the existing selection (the tile reads "add more"), capped at 4
    const room = 4 - photos.length;
    const files = Array.from(e.target.files ?? []).slice(0, Math.max(0, room));
    e.target.value = ''; // allow re-picking the same file after removing it
    if (!files.length) return;
    setPhotos((prev) => [...prev, ...files]);
    setPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
  }

  function removePhoto(i: number) {
    URL.revokeObjectURL(previews[i]);
    setPhotos((f) => f.filter((_, j) => j !== i));
    setPreviews((v) => v.filter((_, j) => j !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || slotStatus !== 'ok') return;
    setPosting(true);
    setSubmitError(null);

    const sb = getSupabase();
    const uploadedUrls: string[] = [];
    const uploadedPaths: string[] = [];
    let failedUploads = 0;

    for (const photo of photos) {
      const ext = photo.name.split('.').pop();
      const path = `listings/${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await sb.storage.from('catches').upload(path, photo);
      if (!error) {
        const { data } = sb.storage.from('catches').getPublicUrl(path);
        uploadedUrls.push(data.publicUrl);
        uploadedPaths.push(path);
      } else {
        failedUploads++;
      }
    }

    if (failedUploads) {
      // Don't publish a listing that is missing photos the seller chose
      if (uploadedPaths.length) await sb.storage.from('catches').remove(uploadedPaths).catch(() => {});
      setSubmitError(t('shop.sell_upload_failed', { failed: failedUploads, total: photos.length }));
      setPosting(false);
      return;
    }

    const { data, error } = await sb.from('listings').insert({
      user_id: userId,
      title: form.title.trim(),
      brand: cleanBrand(form.brand) || null,
      description: form.description.trim() || null,
      category: form.category,
      condition: form.condition,
      price: form.price ? parseFloat(form.price) : null,
      listing_type: form.listing_type,
      emirate: form.emirate || null,
      photos: uploadedUrls,
      contact_whatsapp: form.contact_whatsapp.trim() || null,
      contact_email: form.contact_email.trim() || null,
    }).select('id').single();

    if (!error && data) {
      router.push(`/shop/${data.id}`);
      return;
    }
    setSubmitError(
      error?.message
        ? t('shop.sell_post_failed_reason', { reason: error.message })
        : t('shop.sell_post_failed')
    );
    setPosting(false);
  }

  const field = 'w-full rounded-lg border border-[#8a9aa3] bg-white px-4 py-3 text-sm text-[#182e3c] placeholder-[#66767f] outline-none transition-colors focus:border-[#23675e]';
  const label = 'mb-1.5 block text-sm font-medium text-[#4a5d68]';

  // ── Slot-full gate ──────────────────────────────────────────────────────────
  if (slotStatus === 'full' && slotInfo) {
    return (
      <div dir={dir} className="min-h-screen bg-[#f5f8f7] px-4 pb-16 pt-24 text-[#182e3c] [color-scheme:light]">
        <div className="mx-auto max-w-2xl">
          <Link href="/shop" className="mb-6 inline-flex items-center gap-1.5 text-sm text-[#5b6b77] transition-colors hover:text-[#23675e]">
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t('shop.sell_marketplace')}
          </Link>

          <div className="space-y-5 rounded-2xl border border-amber-300 bg-amber-50 p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-7 w-7 text-amber-700" />
            </div>
            <div>
              <h1 className="mb-1 font-serif text-2xl text-[#15313f]">{t('shop.sell_slots_full')}</h1>
              <p className="text-sm text-[#5b6b77]">
                {t(slotInfo.included + slotInfo.extra === 1 ? 'shop.sell_slots_used_one' : 'shop.sell_slots_used', { used: slotInfo.used, total: slotInfo.included + slotInfo.extra })}{' '}
                {t('shop.sell_free_slots')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-start">
              {/* Buy extra slots */}
              <div className="space-y-2 rounded-xl border border-[#e1e7eb] bg-white p-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-[#23675e]" />
                  <span className="text-sm font-semibold text-[#18333f]">{t('shop.sell_buy_slots')}</span>
                </div>
                <p className="text-xs text-[#5b6b77]">{t('shop.sell_buy_slots_text')}</p>
                <Link href="/advertise#slots" className="block rounded-lg bg-[#23675e] py-2 text-center text-xs font-bold text-white transition-colors hover:bg-[#174e47]">
                  {t('shop.sell_get_slots')}
                </Link>
              </div>
              {/* Upgrade */}
              <div className="space-y-2 rounded-xl border border-[#23675e]/30 bg-[#eaf3ee] p-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#18333f]">{t('shop.sell_upgrade')}</span>
                </div>
                <p className="text-xs text-[#5b6b77]">{t('shop.sell_upgrade_text')}</p>
                <Link href="/dealers/join" className="block rounded-lg bg-[#23675e] py-2 text-center text-xs font-bold text-white transition-colors hover:bg-[#174e47]">
                  {t('shop.sell_see_business')}
                </Link>
              </div>
            </div>

            <p className="text-xs text-[#5b6b77]">
              {rich(t('shop.sell_questions'), { mail: c => <a href="mailto:info@uaeangler.com" className="text-[#23675e] hover:underline">{c}</a> })}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen bg-[#f5f8f7] px-4 pb-16 pt-24 text-[#182e3c] [color-scheme:light]">
      <div className="mx-auto max-w-2xl">
        <Link href="/shop" className="mb-6 inline-flex items-center gap-1.5 text-sm text-[#5b6b77] transition-colors hover:text-[#23675e]">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t('shop.sell_marketplace')}
        </Link>
        <h1 className="mb-1 font-serif text-3xl tracking-tight text-[#15313f]">{t('shop.sell_title')}</h1>

        {/* Slot indicator */}
        {slotInfo && (
          <p className="mb-6 text-sm text-[#5b6b77]">
            {slotInfo.available === Infinity
              ? t('shop.sell_unlimited')
              : t(slotInfo.available === 1 ? 'shop.sell_slots_left_one' : 'shop.sell_slots_left', { n: slotInfo.available })}
            {slotInfo.available !== Infinity && slotInfo.available <= 2 && (
              <Link href="/advertise#slots" className="ms-2 font-medium text-amber-700 hover:underline">{t('shop.sell_get_more')}</Link>
            )}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Photos */}
          <div>
            <label htmlFor="listing-photos" className={label}>{t('shop.sell_photos')}</label>
            <input ref={fileRef} id="listing-photos" type="file" accept="image/*" multiple onChange={handlePhotos} className="hidden" />
            {previews.length > 0 ? (
              <div className="grid grid-cols-4 gap-2">
                {previews.map((p, i) => (
                  <div key={i} className="relative aspect-square overflow-hidden rounded-lg border border-[#e1e7eb] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p} alt="" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => removePhoto(i)}
                      aria-label={t('shop.sell_remove_photo', { n: i + 1 })}
                      className="absolute end-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60">
                      <X className="h-3 w-3 text-white" />
                    </button>
                  </div>
                ))}
                {previews.length < 4 && (
                  <button type="button" onClick={() => fileRef.current?.click()} aria-label={t('shop.sell_add_photos')} className="flex aspect-square items-center justify-center rounded-lg border-2 border-dashed border-[#cbd5dc] text-[#5b6b77] transition-colors hover:border-[#23675e]/60 hover:text-[#23675e]">
                    <Upload className="h-5 w-5" />
                  </button>
                )}
              </div>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#cbd5dc] text-[#5b6b77] transition-colors hover:border-[#23675e]/60 hover:text-[#23675e]">
                <Upload className="h-6 w-6" />
                <span className="text-sm">{t('shop.sell_upload_photos')}</span>
              </button>
            )}
          </div>

          <div>
            <label htmlFor="listing-title" className={label}>{t('shop.sell_field_title')}</label>
            <input id="listing-title" type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t('shop.sell_title_placeholder')} className={field} />
          </div>
          <div>
            <label htmlFor="listing-brand" className={label}>{t('shop.sell_field_brand')}</label>
            <input id="listing-brand" type="text" list="listing-brands" maxLength={60} value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder={t('shop.sell_brand_placeholder')} className={field} />
            <datalist id="listing-brands">{BRANDS.map((b) => <option key={b} value={b} />)}</datalist>
          </div>
          <div>
            <label htmlFor="listing-description" className={label}>{t('shop.sell_field_description')}</label>
            <textarea id="listing-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={t('shop.sell_description_placeholder')} className={`${field} resize-none`} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="listing-category" className={label}>{t('shop.sell_field_category')}</label>
              <select id="listing-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={field}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(t, c)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="listing-condition" className={label}>{t('shop.sell_field_condition')}</label>
              <select id="listing-condition" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} className={field}>
                {CONDITIONS.map((c) => <option key={c.value} value={c.value}>{conditionLabel(t, c.value, c.label)}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="listing-price" className={label}>{t('shop.sell_field_price')}</label>
              <input id="listing-price" type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder={t('shop.sell_price_placeholder')} className={field} />
            </div>
            <div>
              <label htmlFor="listing-emirate" className={label}>{t('shop.sell_field_emirate')}</label>
              <select id="listing-emirate" value={form.emirate} onChange={(e) => setForm({ ...form, emirate: e.target.value })} className={field}>
                <option value="">{t('shop.sell_select')}</option>
                {emirates.map((em) => <option key={em} value={em}>{em}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="listing-whatsapp" className={label}>{t('shop.sell_field_whatsapp')}</label>
              <input id="listing-whatsapp" type="tel" value={form.contact_whatsapp} onChange={(e) => setForm({ ...form, contact_whatsapp: e.target.value })} placeholder="+971 50 000 0000" className={field} />
            </div>
            <div>
              <label htmlFor="listing-email" className={label}>{t('shop.sell_field_email')}</label>
              <input id="listing-email" type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} placeholder={t('shop.sell_optional')} className={field} />
            </div>
          </div>

          {/* Platform fee disclosure */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#e1e7eb] bg-white px-4 py-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5b6b77]" />
            <p className="text-xs leading-relaxed text-[#5b6b77]">
              {rich(t('shop.sell_fee', { pct: percent(GEAR_COMMISSION_BPS) }), {
                b: c => <span className="font-semibold text-[#18333f]">{c}</span>,
                link: c => <Link href="/dealers/join" className="font-medium text-[#23675e] hover:underline">{c}</Link>,
              })}
            </p>
          </div>

          {submitError && (
            <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{submitError}</p>
          )}

          <button type="submit" disabled={posting || !form.title.trim() || slotStatus !== 'ok'} className="w-full rounded-xl bg-[#23675e] py-4 font-bold text-white transition-colors hover:bg-[#174e47] disabled:cursor-not-allowed disabled:opacity-60">
            {posting ? t('shop.sell_posting') : t('shop.sell_post')}
          </button>
        </form>
      </div>
    </div>
  );
}
