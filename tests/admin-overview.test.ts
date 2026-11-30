import test from 'node:test';
import assert from 'node:assert/strict';
import { memberStats, needsAttention, setupChecks, uaeDayStart } from '../lib/admin-overview';
test('sign-up counts follow the UAE day', () => {
  const now = Date.parse('2026-11-30T20:30:00Z'); // 00:30 on 1 December in the UAE
  assert.equal(new Date(uaeDayStart(now)).toISOString(), '2026-11-30T20:00:00.000Z');
  const m = (joined: string, confirmed = true, lastSignIn: string | null = null) => ({ joined, confirmed, lastSignIn });
  assert.deepEqual(memberStats([m('2026-11-30T20:10:00Z'), m('2026-11-30T19:59:00Z', false), m('2026-11-10T00:00:00Z', true, '2026-11-29T00:00:00Z'), m('2025-01-01T00:00:00Z')], now), { total: 4, today: 1, week: 2, month: 3, unconfirmed: 1, active: 1 });
});
test('a failed check is shown, never treated as zero', () => {
  assert.deepEqual(needsAttention([{ key: 'a', label: '', count: 0 }, { key: 'b', label: '', count: 2 }, { key: 'c', label: '', count: null }, { key: 'd', label: '', count: 5 }]).map(x => x.key), ['c', 'd', 'b']);
});
test('setup reports whether settings exist and never their values', () => {
  const secret = 'sk_live_verysecret';
  const on = setupChecks({ STRIPE_SECRET_KEY: secret, STRIPE_WEBHOOK_SECRET: 'whsec_x', CRON_SECRET: 'cron-value' });
  assert.equal(on[0].ok, true); assert.ok(!JSON.stringify(on).includes('verysecret') && !JSON.stringify(on).includes('cron-value'));
  assert.equal(setupChecks({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'y' })[0].ok, false);
  assert.ok(setupChecks({}).every(x => !x.ok));
});
