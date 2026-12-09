import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getStripe } from '@/lib/stripe';
import { settleOrder, type PayoutOrder } from '@/lib/commerce-payouts';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Cron: pay sellers whose hold has ended and send refunds an admin approved. */
export async function GET(req: NextRequest) {
  const expected = process.env.CRON_SECRET;
  const token = Buffer.from(req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '');
  if (!expected || token.length !== Buffer.byteLength(expected) || !timingSafeEqual(token, Buffer.from(expected))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (process.env.COMMERCE_PAYOUTS_ENABLED !== 'true') return NextResponse.json({ enabled: false });
  const db = getSupabaseAdmin();
  const { data, error } = await db.rpc('claim_commerce_payouts');
  if (error) return NextResponse.json({ error: 'Unable to claim payouts' }, { status: 503 });
  let settled = 0, deferred = 0;
  for (const claimed of (data ?? []) as PayoutOrder[]) {
    try {
      // Re-read: a chargeback may have frozen the order since it was claimed.
      const { data: order, error: readError } = await db.from('commerce_orders').select('id,hold_status,frozen,total_fils,commission_fils,stripe_account_id,stripe_payment_intent_id').eq('id', claimed.id).single();
      if (readError || !order) throw new Error('Order unavailable');
      const result = await settleOrder(getStripe(), order as PayoutOrder);
      const { error: saveError } = await db.rpc('record_commerce_payout', { p_order: order.id, p_kind: result.kind, p_stripe_id: result.id, p_fee: result.feeFils ?? null });
      if (saveError) throw new Error('Payout made but not recorded; it will be matched on retry');
      settled++;
    } catch (e) {
      const message = e instanceof Error ? e.message.slice(0, 300) : 'failed';
      console.error('[commerce payout]', claimed.id, message);
      await db.from('commerce_orders').update({ last_payout_error: message }).eq('id', claimed.id);
      deferred++;
    }
  }
  return NextResponse.json({ settled, deferred });
}
