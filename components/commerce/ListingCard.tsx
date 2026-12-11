/* Product images are seller uploads; retain their original aspect ratio. */
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { Package, Truck, Tag } from 'lucide-react';
import { PROMOTION_LABELS, type ListingPromotion } from '@/lib/commerce';
import { getT } from '@/lib/i18n/server';
import { conditionLabel, promoLabel, stockText } from '@/lib/i18n/shop';

export type ShopListing = {
  id: string; user_id: string; title: string; price: number | null; photos: string[] | null; condition: string; category: string;
  emirate: string | null; is_boosted: boolean | null; stock_quantity: number | null; created_at: string;
  profiles: { display_name: string | null; shop_name: string | null; verified_retailer: boolean | null; subscription_tier: string | null } | null;
};
const aed = (n: number) => `AED ${Number(n).toLocaleString('en-AE')}`;

export default async function ListingCard({ listing: l, promo, deliveryDays }: { listing: ShopListing; promo?: ListingPromotion; deliveryDays?: number }) {
  const { t } = await getT();
  const stock = stockText(t, l.condition, l.stock_quantity);
  return (
    <Link href={`/shop/${l.id}`} className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-lg">
      <div className="relative flex aspect-square items-center justify-center bg-white p-4 sm:p-5">
        {l.photos?.[0] ? <img src={l.photos[0]} alt={l.title} loading="lazy" className="h-full w-full object-contain" /> : <Package size={48} className="text-slate-200" />}
        <div className="absolute start-2 top-2 flex flex-col items-start gap-1 sm:start-3 sm:top-3">
          <span className="rounded-full bg-[#f3f7f5] px-2 py-1 text-[10px] font-medium text-teal-900">{l.condition === 'new' || l.condition === 'like_new' ? conditionLabel(t, l.condition) : t('shop.market_used')}</span>
          {promo && <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700"><Tag size={10} />{promoLabel(t, promo.tag, PROMOTION_LABELS[promo.tag])}</span>}
        </div>
        {l.is_boosted && <span className="absolute end-2 top-2 rounded-full border border-[#d4af5a]/60 bg-[#faf3e3] px-2 py-1 text-[10px] font-semibold text-[#76540f] sm:end-3 sm:top-3">{t('listing.featured')}</span>}
      </div>
      <div className="flex flex-1 flex-col border-t border-slate-100 p-3 sm:p-4">
        <p className="truncate text-xs text-slate-600">{l.profiles?.shop_name || l.profiles?.display_name || t('listing.default_seller')}{l.profiles?.verified_retailer ? t('listing.verified') : ''}</p>
        <h3 className="mt-1.5 line-clamp-2 min-h-10 text-sm font-medium group-hover:text-teal-800">{l.title}</h3>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg font-semibold text-slate-900">{l.price != null ? aed(l.price) : t('listing.ask_price')}</span>
          {promo?.previousPrice != null && <s className="relative text-xs text-slate-600"><span className="sr-only">{t('listing.was')}</span>{aed(promo.previousPrice)}</s>}
        </p>
        <div className="mt-auto space-y-1 pt-2 text-xs">
          {deliveryDays != null && l.stock_quantity !== 0 && <p className="flex items-center gap-1.5 text-teal-900"><Truck size={13} className="shrink-0" />{t(deliveryDays === 1 ? 'listing.ships_in_one' : 'listing.ships_in', { n: deliveryDays })}</p>}
          {stock && <p className="font-semibold text-red-700">{stock}</p>}
          <p className="text-slate-600">{l.emirate || t('listing.uae')}</p>
        </div>
      </div>
    </Link>
  );
}
