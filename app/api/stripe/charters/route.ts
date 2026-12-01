import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { chargeWithTransfer } from '@/lib/charter-payments';
import { getStripe } from '@/lib/stripe';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { notifyBooking } from '@/lib/charter-notify';

/** Stripe's messages about charter deposits and operators' payout accounts. Has its own signing secret. */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_CHARTER_WEBHOOK_SECRET, signature = req.headers.get('stripe-signature');
  if (!secret || !signature) return NextResponse.json({ error: 'Not configured' }, { status: 400 });
  let event: Stripe.Event;
  try { event = getStripe().webhooks.constructEvent(await req.text(), signature, secret); } catch { return NextResponse.json({ error: 'Invalid signature' }, { status: 400 }); }
  const db = getSupabaseAdmin();
  try {
    if (event.type === 'checkout.session.completed' && event.data.object.metadata?.charterBookingId && event.data.object.payment_status === 'paid') {
      const s = event.data.object, intent = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id;
      if (!intent) throw new Error('No payment intent');
      const c = await chargeWithTransfer(getStripe(), intent);
      const bt = c.balance_transaction as Stripe.BalanceTransaction | null;
      const { data, error } = await db.rpc('record_charter_deposit', { p_event: event.id, p_session: s.id, p_amount: s.amount_total, p_currency: s.currency, p_intent: intent, p_charge: c.id, p_transfer: typeof c.transfer === 'string' ? c.transfer : c.transfer?.id ?? null, p_fee: bt?.fee ?? null });
      if (error) throw new Error(error.message);
      if (data !== 'duplicate') {
        const { data: b } = await db.from('charter_bookings').select('id,ref,boat_name,trip_name,starts_at,guest_id,operator_id,status').eq('id', s.metadata!.charterBookingId).maybeSingle();
        if (b && data === 'confirmed') { await notifyBooking(b, 'guest', 'Your charter is confirmed'); await notifyBooking(b, 'operator', 'Deposit received: booking confirmed'); }
        if (b && data === 'late') await notifyBooking(b, 'guest', 'The date was no longer available. Your deposit is being refunded in full');
      }
    } else if (event.type === 'account.updated') {
      const a = event.data.object;
      const { error } = await db.from('charter_operators').update({ payouts_ready: a.capabilities?.transfers === 'active' && a.payouts_enabled === true }).eq('stripe_account_id', a.id);
      if (error) throw new Error(error.message);
    }
    return NextResponse.json({ received: true });
  } catch (e) {
    console.error('[charter webhook]', event.type, e instanceof Error ? e.message : 'failed');
    return NextResponse.json({ error: 'Retry' }, { status: 500 });
  }
}
