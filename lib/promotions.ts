/** Server only: product_promotions has no public RLS policy by design. */
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { pickPromotion, type ListingPromotion, type PromotionRow } from '@/lib/commerce';

/** Approved badges by listing id. Badges are decorative: failures never break the page. */
export async function getListingPromotions(listings: Array<{ id: string; price: number | null }>): Promise<Record<string, ListingPromotion>> {
  if (!listings.length) return {};
  try {
    let query = getSupabaseAdmin()
      .from('product_promotions')
      .select('listing_id, tag, previous_price_fils, ad_banner_bids!inner(status)')
      .in('listing_id', listings.map(l => l.id))
      .eq('approved', true);
    // Shoppers only see badges for a live campaign; draft/demo ones stay previewable in local dev.
    if (process.env.NODE_ENV === 'production') query = query.eq('ad_banner_bids.status', 'active');
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as unknown as Array<PromotionRow & { listing_id: string }>;
    const result: Record<string, ListingPromotion> = {};
    for (const l of listings) {
      const promo = pickPromotion(rows.filter(r => r.listing_id === l.id), l.price);
      if (promo) result[l.id] = promo;
    }
    return result;
  } catch (e) {
    console.error('Listing promotions unavailable', e);
    return {};
  }
}

/** Days to ship by seller id, for sellers set up for online orders. */
export async function getDeliveryDays(listings: Array<{ user_id: string }>): Promise<Record<string, number>> {
  if (!listings.length) return {};
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('commerce_merchants')
      .select('user_id, delivery_days')
      .in('user_id', [...new Set(listings.map(l => l.user_id))])
      .eq('enabled', true);
    if (error) throw error;
    return Object.fromEntries((data ?? []).filter(m => m.delivery_days).map(m => [m.user_id, m.delivery_days]));
  } catch (e) {
    console.error('Delivery times unavailable', e);
    return {};
  }
}
