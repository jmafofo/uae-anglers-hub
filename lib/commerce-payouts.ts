import type Stripe from 'stripe';

export type PayoutOrder = { id: string; hold_status: string; frozen: boolean; total_fils: number; commission_fils: number; stripe_account_id: string; stripe_payment_intent_id: string | null };
export type PayoutStripe = Pick<Stripe, 'paymentIntents' | 'transfers' | 'refunds'>;
export const transferGroup = (orderId: string) => `commerce_${orderId}`;

/**
 * Pay the seller or refund the buyer for one claimed order.
 * Stripe forgets idempotency keys, so an earlier success that we failed to record
 * is looked up first; a retry days later must never move the money twice.
 */
export async function settleOrder(stripe: PayoutStripe, o: PayoutOrder): Promise<{ kind: 'release' | 'refund'; id: string; feeFils?: number }> {
  if (o.frozen) throw new Error('Order is under review');
  if (!o.stripe_payment_intent_id) throw new Error('Missing payment');
  const intent = await stripe.paymentIntents.retrieve(o.stripe_payment_intent_id, { expand: ['latest_charge.balance_transaction'] });
  const charge = intent.latest_charge;
  if (intent.status !== 'succeeded' || !charge || typeof charge === 'string') throw new Error('Payment is not settled');
  if (intent.currency !== 'aed' || intent.amount_received !== o.total_fils) throw new Error('Payment amount does not match the order');

  if (o.hold_status === 'refunding') {
    if ((await stripe.transfers.list({ transfer_group: transferGroup(o.id), limit: 1 })).data.length) throw new Error('Seller was already paid; recover the transfer before refunding');
    const previous = (await stripe.refunds.list({ payment_intent: intent.id, limit: 100 })).data.filter(r => r.status !== 'failed' && r.status !== 'canceled');
    if (previous.length) {
      if (previous.length > 1 || previous[0].amount !== o.total_fils) throw new Error('A different refund already exists');
      if (previous[0].status !== 'succeeded') throw new Error('Refund is still processing');
      return { kind: 'refund', id: previous[0].id };
    }
    const refund = await stripe.refunds.create({ payment_intent: intent.id, metadata: { commerceOrderId: o.id } }, { idempotencyKey: `commerce-refund-${o.id}` });
    if (refund.status !== 'succeeded') throw new Error('Refund is still processing');
    return { kind: 'refund', id: refund.id };
  }
  if (o.hold_status !== 'releasing') throw new Error('Order is not ready to settle');
  if (charge.refunded || charge.amount_refunded > 0 || charge.disputed) throw new Error('Payment was refunded or disputed');
  // The seller bears the card fee, so pay out only once Stripe has reported the exact amount.
  const bt = charge.balance_transaction;
  if (!bt || typeof bt === 'string' || bt.currency !== 'aed' || !Number.isSafeInteger(bt.fee) || bt.fee < 0) throw new Error('Card fee is not available in AED');
  const feeFils = bt.fee;
  const amount = o.total_fils - o.commission_fils - feeFils;
  if (amount <= 0) throw new Error('Fees exceed the order total');
  const existing = (await stripe.transfers.list({ transfer_group: transferGroup(o.id), limit: 10 })).data;
  if (existing.length) {
    if (existing.length > 1 || existing[0].amount !== amount || existing[0].destination !== o.stripe_account_id || existing[0].reversed) throw new Error('A different transfer already exists');
    return { kind: 'release', id: existing[0].id, feeFils };
  }
  const transfer = await stripe.transfers.create({ amount, currency: 'aed', destination: o.stripe_account_id, source_transaction: charge.id, transfer_group: transferGroup(o.id), metadata: { commerceOrderId: o.id } }, { idempotencyKey: `commerce-release-${o.id}` });
  return { kind: 'release', id: transfer.id, feeFils };
}
