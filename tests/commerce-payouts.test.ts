import test from 'node:test';
import assert from 'node:assert/strict';
import { settleOrder, type PayoutOrder, type PayoutStripe } from '../lib/commerce-payouts';

const order = (x: Partial<PayoutOrder> = {}): PayoutOrder => ({ id: 'o1', hold_status: 'releasing', frozen: false, total_fils: 10000, commission_fils: 500, stripe_account_id: 'acct_1', stripe_payment_intent_id: 'pi_1', ...x });
function fake(opts: { charge?: object; amount?: number; status?: string; transfers?: object[]; refunds?: object[]; refundStatus?: string } = {}) {
  const calls: Array<[string, Record<string, unknown>, { idempotencyKey?: string }]> = [];
  const stripe = {
    paymentIntents: { retrieve: async () => ({ id: 'pi_1', status: opts.status ?? 'succeeded', currency: 'aed', amount_received: opts.amount ?? 10000, latest_charge: { id: 'ch_1', refunded: false, amount_refunded: 0, disputed: false, balance_transaction: { currency: 'aed', fee: 390 }, ...opts.charge } }) },
    transfers: { list: async () => ({ data: opts.transfers ?? [] }), create: async (p: Record<string, unknown>, o: { idempotencyKey?: string }) => { calls.push(['transfer', p, o]); return { id: 'tr_new' }; } },
    refunds: { list: async () => ({ data: opts.refunds ?? [] }), create: async (p: Record<string, unknown>, o: { idempotencyKey?: string }) => { calls.push(['refund', p, o]); return { id: 're_new', status: opts.refundStatus ?? 'succeeded' }; } },
  };
  return { stripe: stripe as unknown as PayoutStripe, calls };
}
test('release pays the seller the total minus commission and card fee from the original charge', async () => {
  const f = fake();
  assert.deepEqual(await settleOrder(f.stripe, order()), { kind: 'release', id: 'tr_new', feeFils: 390 });
  assert.equal(f.calls[0][1].amount, 9110); assert.equal(f.calls[0][1].source_transaction, 'ch_1'); assert.equal(f.calls[0][1].destination, 'acct_1');
  assert.equal(f.calls[0][2].idempotencyKey, 'commerce-release-o1');
  const dealer = fake(); await settleOrder(dealer.stripe, order({ commission_fils: 0 })); assert.equal(dealer.calls[0][1].amount, 9610);
});
test('an unrecorded earlier payout is matched, never repeated', async () => {
  const f = fake({ transfers: [{ id: 'tr_old', amount: 9110, destination: 'acct_1', reversed: false }] });
  assert.deepEqual(await settleOrder(f.stripe, order()), { kind: 'release', id: 'tr_old', feeFils: 390 });
  const r = fake({ refunds: [{ id: 're_old', amount: 10000, status: 'succeeded' }] });
  assert.deepEqual(await settleOrder(r.stripe, order({ hold_status: 'refunding' })), { kind: 'refund', id: 're_old' });
  assert.equal(f.calls.length + r.calls.length, 0);
});
test('money never moves when something is wrong', async () => {
  const cases: Array<[Parameters<typeof fake>[0], Partial<PayoutOrder>]> = [
    [{}, { frozen: true }], [{}, { hold_status: 'held' }], [{}, { hold_status: 'released' }], [{}, { stripe_payment_intent_id: null }],
    [{ status: 'processing' }, {}], [{ amount: 1 }, {}], [{ charge: { disputed: true } }, {}], [{ charge: { balance_transaction: null } }, {}], [{ charge: { balance_transaction: 'txn_1' } }, {}], [{ charge: { balance_transaction: { currency: 'usd', fee: 1 } } }, {}], [{ charge: { balance_transaction: { currency: 'aed', fee: 9500 } } }, {}], [{ charge: { amount_refunded: 1 } }, {}],
    [{ transfers: [{ id: 'x', amount: 1, destination: 'acct_1' }] }, {}], [{ transfers: [{ id: 'x', amount: 9110, destination: 'acct_2' }] }, {}],
    [{ transfers: [{ id: 'x' }] }, { hold_status: 'refunding' }], [{ refunds: [{ id: 'x', amount: 1, status: 'succeeded' }] }, { hold_status: 'refunding' }],
  ];
  for (const [opts, o] of cases) { const f = fake(opts); await assert.rejects(settleOrder(f.stripe, order(o))); assert.equal(f.calls.length, 0); }
});
test('a pending refund is not recorded as finished, and a failed one can be retried', async () => {
  await assert.rejects(settleOrder(fake({ refundStatus: 'pending' }).stripe, order({ hold_status: 'refunding' })), /processing/);
  const f = fake({ refunds: [{ id: 'bad', amount: 10000, status: 'failed' }] });
  assert.equal((await settleOrder(f.stripe, order({ hold_status: 'refunding' }))).id, 're_new');
});
