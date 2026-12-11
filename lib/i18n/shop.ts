type T = (key: string, vars?: Record<string, string | number>) => string;

const CATEGORY: Record<string, string> = { All: 'shop.cat_all', Rod: 'shop.cat_rod', Reel: 'shop.cat_reel', Lure: 'shop.cat_lure', Accessories: 'shop.cat_accessories', Boat: 'shop.cat_boat', Other: 'shop.cat_other' };
const CONDITION: Record<string, string> = { new: 'shop.cond_new', like_new: 'shop.cond_like_new', good: 'shop.cond_good', fair: 'shop.cond_fair', used: 'shop.cond_used' };
const PROMO: Record<string, string> = { featured: 'shop.promo_featured', new_on_market: 'shop.promo_new_on_market', hot_deal: 'shop.promo_hot_deal' };

/** Shop category (stored value such as 'Rod') in the reader's language. */
export const categoryLabel = (t: T, value: string, fallback = value) => (CATEGORY[value] ? t(CATEGORY[value]) : fallback);
/** Item condition (stored value such as 'like_new') in the reader's language. */
export const conditionLabel = (t: T, value: string, fallback = value) => (CONDITION[value] ? t(CONDITION[value]) : fallback);
/** Promotion badge in the reader's language. */
export const promoLabel = (t: T, tag: string, fallback = tag) => (PROMO[tag] ? t(PROMO[tag]) : fallback);
/** Stock line for new stock: out of stock, or only a few left. */
export function stockText(t: T, condition: string, stock: number | null): string | null {
  if (stock === 0) return t('listing.out_of_stock');
  return condition === 'new' && stock !== null && stock <= 3 ? t('listing.only_left', { n: stock }) : null;
}

const ORDER_WORDS = ['awaiting_payment', 'paid', 'preparing', 'shipped', 'delivered', 'completed', 'refunded', 'refunding', 'cancelled', 'reserved', 'payment_confirmed', 'payment_cancelled', 'seller_paid', 'buyer_refunded', 'problem_reported', 'admin_released', 'admin_refunded', 'carrier_delivered', 'charter_booked', 'held', 'releasing', 'released'];
/** An order status or order event (stored as e.g. 'awaiting_payment') in the reader's language. */
export function orderWord(t: T, value: string): string {
  if (ORDER_WORDS.includes(value)) return t(`order.st_${value}`);
  const s = value.replaceAll('_', ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const BOOKING = ['requested', 'accepted', 'confirmed', 'rescheduling', 'declined', 'expired', 'cancelled', 'completed'];
/** A charter booking status in the reader's language. */
export const bookingStatus = (t: T, status: string, fallback = status) => (BOOKING.includes(status) ? t(`booking2.st_${status}`) : fallback);

/** "2 h 5 min left" in the reader's language. */
export function timeLeftText(t: T, until: string | null, now: number) {
  if (!until) return '';
  const m = Math.floor((Date.parse(until) - now) / 60000);
  if (m <= 0) return t('booking2.time_up');
  return m >= 60 ? t('booking2.left_hours', { h: Math.floor(m / 60), m: m % 60 }) : t('booking2.left_minutes', { m });
}
