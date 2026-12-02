/** AED amounts are stored as integer fils; never calculate commission in floats. */
/** Must match reserve_commerce_order in the database. */
export const CHARTER_COMMISSION_BPS = 1000;
export const GEAR_COMMISSION_BPS = 1000; // individuals; dealers pay none
export const percent = (bps: number) => `${bps / 100}%`;
export function charterAmounts(totalFils: number) {
  if (!Number.isSafeInteger(totalFils) || totalFils <= 0) throw new Error('Invalid trip price');
  const commissionFils = Math.round(totalFils * CHARTER_COMMISSION_BPS / 10000);
  return { totalFils, commissionFils, operatorFils: totalFils - commissionFils };
}
export type OrderStatus = 'awaiting_payment' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'completed' | 'cancelled' | 'refund_pending' | 'refunded';
export function canSellerTransition(kind: 'gear' | 'charter', from: OrderStatus, to: OrderStatus) {
  return kind === 'gear' ? (from === 'paid' && to === 'preparing') || (from === 'preparing' && to === 'shipped')
    : from === 'paid' && to === 'completed';
}
export function isOverdueDelivery(order: { kind: string; status: string; deliverBy: string | null }, now = Date.now()) {
  return order.kind === 'gear' && ['paid', 'preparing', 'shipped'].includes(order.status)
    && !!order.deliverBy && Date.parse(order.deliverBy) < now;
}
export const PROMOTION_LABELS = { featured: 'Featured', new_on_market: 'New on the market', hot_deal: 'Hot Deal' } as const;
export type PromotionTag = keyof typeof PROMOTION_LABELS;
export function hasRealDiscount(price: number, previousPrice: number | null) {
  return Number.isFinite(price) && price > 0 && previousPrice !== null && Number.isFinite(previousPrice) && previousPrice > price;
}
export type PromotionRow = { tag: PromotionTag; previous_price_fils: number | null };
export type ListingPromotion = { tag: PromotionTag; previousPrice: number | null };
const PROMOTION_PRIORITY: PromotionTag[] = ['hot_deal', 'new_on_market', 'featured'];
/** One badge per listing; a previous price is shown only when it is a genuine discount. */
export function pickPromotion(rows: PromotionRow[], price: number | null): ListingPromotion | null {
  const row = PROMOTION_PRIORITY.map(tag => rows.find(r => r.tag === tag)).find(r => r !== undefined);
  if (!row) return null;
  const previous = row.previous_price_fils === null ? null : row.previous_price_fils / 100;
  return { tag: row.tag, previousPrice: price !== null && hasRealDiscount(price, previous) ? previous : null };
}

export function gearAmounts(subtotalFils: number, shippingFils: number, sellerClass: 'individual' | 'dealer') {
  if (!Number.isSafeInteger(shippingFils) || shippingFils < 0) throw new Error('Invalid delivery price');
  if (!Number.isSafeInteger(subtotalFils) || subtotalFils <= 0) throw new Error('Invalid price');
  const commissionFils = sellerClass === 'dealer' ? 0 : Math.round(subtotalFils * GEAR_COMMISSION_BPS / 10000);
  const totalFils = subtotalFils + shippingFils;
  if (!Number.isSafeInteger(totalFils)) throw new Error('Invalid total');
  return { totalFils, commissionFils, sellerFils: totalFils - commissionFils };
}

/** Annual rent is twelve months with the user's 20% discount. */
export function dealerRentalAmount(monthlyFils: number, billingCycle: 'monthly' | 'annual') {
  if (!Number.isSafeInteger(monthlyFils) || monthlyFils <= 0 || monthlyFils > Math.floor(Number.MAX_SAFE_INTEGER / 12)) throw new Error('Invalid rental price');
  return billingCycle === 'annual' ? Math.round(monthlyFils * 12 * 0.8) : monthlyFils;
}
