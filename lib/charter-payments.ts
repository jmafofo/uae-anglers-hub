import type Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';

/** The operator's share goes to their bank this long after the trip: once the guest can no longer report a problem. */
export const PAYOUT_HOURS_AFTER = 48;
/** Off unless switched on, and a live key is refused unless live payments are switched on as well. */
export function paymentsOpen(env: Record<string, string | undefined> = process.env) {
  const key = env.STRIPE_SECRET_KEY ?? '';
  return env.CHARTER_PAYMENTS_ENABLED === 'true' && (/^(sk|rk)_test_/.test(key) || (/^(sk|rk)_live_/.test(key) && env.CHARTER_PAYMENTS_LIVE === 'true'));
}

type Booking = { id: string; ref: string; boat_name: string; trip_name: string; deposit_fils: number; commission_fils: number; status: string; expires_at: string | null };
/** Destination charge, no on_behalf_of (Stripe's rule for UAE platforms). The operator's part is fixed by transfer_data.amount. */
export function depositSession(b: Booking, account: string, email: string | undefined, site: string, now: number, recovered = 0): Stripe.Checkout.SessionCreateParams {
  const left = Math.floor((Date.parse(b.expires_at ?? '') - now) / 1000);
  // Stripe keeps a payment page open at least 30 minutes; it must not outlast the hold on the date.
  if (b.status !== 'accepted' || !(left >= 1860)) throw new Error('Too little time is left to pay. Ask for the date again.');
  return {
    mode: 'payment', payment_method_types: ['card'], customer_email: email, client_reference_id: b.id,
    metadata: { charterBookingId: b.id },
    line_items: [{ quantity: 1, price_data: { currency: 'aed', unit_amount: b.deposit_fils, product_data: { name: `Deposit: ${b.boat_name}, ${b.trip_name}`, description: b.ref } } }],
    payment_intent_data: { transfer_data: { destination: account, amount: b.deposit_fils - b.commission_fils - recovered }, metadata: { charterBookingId: b.id }, transfer_group: b.ref },
    expires_at: Math.floor(now / 1000) + Math.min(left, 3600),
    success_url: `${site}/charter-bookings/${b.id}?paid=1`, cancel_url: `${site}/charter-bookings/${b.id}`,
  };
}

/** Stripe records the transfer a moment after the payment. Without it a refund could not be recovered, so this
 *  waits briefly and then fails, and Stripe sends the message again. */
export async function chargeWithTransfer(stripe: { paymentIntents: Pick<Stripe['paymentIntents'], 'retrieve'> }, intent: string, wait = 1500): Promise<Stripe.Charge> {
  for (let i = 0; i < 4; i++) {
    const pi = await stripe.paymentIntents.retrieve(intent, { expand: ['latest_charge.balance_transaction'] });
    const c = pi.latest_charge;
    if (c && typeof c === 'object' && c.transfer) return c;
    await new Promise(r => setTimeout(r, wait));
  }
  throw new Error('Transfer not recorded yet');
}

/** Card fees the operator owes, taken from this deposit but never the whole of their share. Negative gives a credit back. */
export const feeToRecover = (owed: number, deposit: number, commission: number) => Math.max(-commission, Math.min(owed, deposit - commission - 100));

type Job = { booking_id: string; job: 'refund' | 'payout'; transfer_id: string | null; charge_id: string | null; stripe_account_id: string; amount: number; reverse_fils: number; reversal_id: string | null };
export type Money = Pick<Stripe, 'transfers' | 'refunds' | 'payouts'>;
/** Moves what is due. Every call is safe to repeat: the same booking always uses the same idempotency key. */
export async function moveCharterMoney(db: Pick<SupabaseClient, 'rpc' | 'from'>, stripe: Money, alert: (text: string) => Promise<void>) {
  const { data, error } = await db.rpc('claim_charter_money', { p_limit: 20, p_hours_after: PAYOUT_HOURS_AFTER });
  if (error) throw new Error(error.message);
  const out = { refunded: 0, paidOut: 0, failed: 0 };
  const save = async (id: string, row: Record<string, unknown>) => { const { error: e } = await db.from('charter_payments').update(row).eq('booking_id', id); if (e) throw new Error(e.message); };
  for (const j of (data ?? []) as Job[]) {
    try {
      if (j.job === 'refund') {
        // The operator's part comes back first, so a refund is never paid out of UAEAngler's own money.
        if (j.reverse_fils > 0 && !j.reversal_id) {
          if (!j.transfer_id) throw new Error('No transfer recorded');
          const r = await stripe.transfers.createReversal(j.transfer_id, { amount: j.reverse_fils }, { idempotencyKey: `charter-reversal-${j.booking_id}` });
          await save(j.booking_id, { reversal_id: r.id, reversed_fils: j.reverse_fils });
        }
        let refund: string | null = null;
        if (j.amount > 0) {
          if (!j.charge_id) throw new Error('No charge recorded');
          refund = (await stripe.refunds.create({ charge: j.charge_id, amount: j.amount, reverse_transfer: false }, { idempotencyKey: `charter-refund-${j.booking_id}` })).id;
        }
        await save(j.booking_id, { refund_id: refund, refunded_fils: j.amount, refunded_at: new Date().toISOString(), last_error: null, next_attempt_at: new Date().toISOString() });
        out.refunded++;
      } else {
        const p = await stripe.payouts.create({ amount: j.amount, currency: 'aed', metadata: { charterBookingId: j.booking_id } }, { stripeAccount: j.stripe_account_id, idempotencyKey: `charter-payout-${j.booking_id}` });
        await save(j.booking_id, { payout_id: p.id, payout_fils: j.amount, paid_out_at: new Date().toISOString(), last_error: null });
        out.paidOut++;
      }
    } catch (e) {
      out.failed++;
      const text = e instanceof Error ? e.message.slice(0, 300) : 'failed';
      console.error('[charter money]', j.job, j.booking_id, text);
      await db.from('charter_payments').update({ last_error: text }).eq('booking_id', j.booking_id);
      if (j.job === 'refund') {
        const { data: first } = await db.from('charter_payments').update({ alerted_at: new Date().toISOString() }).eq('booking_id', j.booking_id).is('alerted_at', null).select('booking_id');
        if (first?.length) await alert(`A charter refund could not be sent yet (booking ${j.booking_id}). It will be tried again every 30 minutes. Reason: ${text}`).catch(() => {});
      }
    }
  }
  return out;
}
