import test from 'node:test';
import assert from 'node:assert/strict';
import { chargeWithTransfer, depositSession, feeToRecover, moveCharterMoney, paymentsOpen, type Money } from '../lib/charter-payments';
const now = Date.parse('2026-12-01T00:00Z');
const b = { id: 'b', ref: 'CH-1', boat_name: 'B', trip_name: 'T', deposit_fils: 50000, commission_fils: 15000, status: 'accepted', expires_at: '2026-12-02T00:00Z' };
test('payments stay off, and a live key needs its own switch', () => {
  const t = { STRIPE_SECRET_KEY: 'sk_test_x', CHARTER_PAYMENTS_ENABLED: 'true' }, l = { ...t, STRIPE_SECRET_KEY: 'sk_live_x' };
  assert.equal(paymentsOpen({}), false); assert.equal(paymentsOpen({ ...t, CHARTER_PAYMENTS_ENABLED: undefined }), false);
  assert.equal(paymentsOpen(t), true); assert.equal(paymentsOpen(l), false); assert.equal(paymentsOpen({ ...l, CHARTER_PAYMENTS_LIVE: 'true' }), true);
});
test('the deposit is a UAE destination charge that never outlasts the hold', () => {
  const s = depositSession(b, 'acct_1', undefined, 'https://x', now);
  assert.deepEqual(s.payment_intent_data!.transfer_data, { destination: 'acct_1', amount: 35000 });
  assert.equal('on_behalf_of' in s.payment_intent_data!, false); assert.equal(s.line_items![0].price_data!.unit_amount, 50000);
  const near = depositSession({ ...b, expires_at: '2026-12-01T00:40Z' }, 'a', undefined, 'x', now); assert.equal(near.expires_at, now / 1000 + 2400);
  for (const bad of [{ expires_at: '2026-12-01T00:20Z' }, { expires_at: null }, { status: 'confirmed' }]) assert.throws(() => depositSession({ ...b, ...bad }, 'a', undefined, 'x', now));
});
function run(jobs: object[], fail?: string) {
  const calls: unknown[][] = [], saves: Record<string, unknown>[] = [], alerts: string[] = [];
  const step = (n: string, id: string) => async (...a: unknown[]) => { calls.push([n, ...a]); if (fail === n) throw new Error('insufficient'); return { id }; };
  const stripe = { transfers: { createReversal: step('reverse', 'trr') }, refunds: { create: step('refund', 're') }, payouts: { create: step('payout', 'po') } } as unknown as Money;
  const chain = (row: Record<string, unknown>) => { saves.push(row); const r = { error: null, eq: () => r, is: () => r, select: async () => ({ data: [{}] }) }; return r; };
  const db = { rpc: async () => ({ data: jobs, error: null }), from: () => ({ update: chain }) } as never;
  return moveCharterMoney(db, stripe, async t => { alerts.push(t); }).then(out => ({ out, calls, saves, alerts }));
}
const job = { booking_id: 'b', job: 'refund', transfer_id: 'tr', charge_id: 'ch', stripe_account_id: 'acct', amount: 25000, reverse_fils: 10000, reversal_id: null };
test('a half refund takes back only the operator’s part, before refunding', async () => {
  const r = await run([job]);
  assert.deepEqual(r.calls.map(c => c[0]), ['reverse', 'refund']);
  assert.deepEqual(r.calls[0].slice(1), ['tr', { amount: 10000 }, { idempotencyKey: 'charter-reversal-b' }]);
  assert.deepEqual(r.calls[1].slice(1), [{ charge: 'ch', amount: 25000, reverse_transfer: false }, { idempotencyKey: 'charter-refund-b' }]);
});
test('if the operator’s part cannot be recovered, nothing is refunded from our money and support is told', async () => {
  const r = await run([job], 'reverse');
  assert.deepEqual(r.calls.map(c => c[0]), ['reverse']); assert.equal(r.out.failed, 1); assert.equal(r.alerts.length, 1);
});
test('a retry does not reverse twice', async () => { assert.deepEqual((await run([{ ...job, reversal_id: 'trr' }])).calls.map(c => c[0]), ['refund']); });
test('a share is paid out from the operator’s own account, once per booking', async () => {
  const r = await run([{ ...job, job: 'payout', amount: 35000, reverse_fils: 0 }]);
  assert.equal(r.calls.length, 1); assert.deepEqual(r.calls[0][2], { stripeAccount: 'acct', idempotencyKey: 'charter-payout-b' });
  assert.equal((await run([{ ...job, job: 'payout' }], 'payout')).alerts.length, 0);
});

test('a deposit is recorded only once Stripe shows the transfer', async () => {
  let n = 0; const api = (after: number) => ({ paymentIntents: { retrieve: async () => ({ latest_charge: { id: 'ch', transfer: n++ >= after ? 'tr' : null } }) } }) as never;
  assert.equal((await chargeWithTransfer(api(2), 'pi', 1)).transfer, 'tr');
  n = 0; await assert.rejects(chargeWithTransfer(api(99), 'pi', 1), /not recorded/);
});

test('a fee owed by the operator comes out of their next share, never all of it', () => {
  assert.equal(feeToRecover(2153, 50000, 20000), 2153); assert.equal(feeToRecover(0, 50000, 20000), 0);
  assert.equal(feeToRecover(99999, 50000, 20000), 29900); assert.equal(feeToRecover(-2153, 50000, 20000), -2153);
  assert.equal((depositSession({ ...b, commission_fils: 20000 }, 'a', undefined, 'x', now, 2153).payment_intent_data!.transfer_data as { amount: number }).amount, 27847);
});
