import test from 'node:test';
import assert from 'node:assert/strict';
import { BUSINESS_PRICE_LABEL, LIVE_SUBSCRIPTION, businessPriceProblem, dealerSignupOpen } from '../lib/business-plan';
const good = { active: true, currency: 'aed', unit_amount: 29900, type: 'recurring', recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' } };
test('only the advertised AED 299 monthly price can be charged', () => {
  assert.equal(businessPriceProblem(good), null);
  const r = good.recurring;
  for (const bad of [{ active: false }, { currency: 'usd' }, { unit_amount: 79900 }, { unit_amount: null }, { type: 'one_time', recurring: null }, { recurring: { ...r, interval: 'year' } }, { recurring: { ...r, interval_count: 3 } }, { recurring: { ...r, usage_type: 'metered' } }]) assert.ok(businessPriceProblem({ ...good, ...bad }), JSON.stringify(bad));
});
test('a second subscription is blocked while one could still bill', () => {
  for (const s of ['active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete']) assert.ok(LIVE_SUBSCRIPTION.has(s));
  for (const s of ['canceled', 'incomplete_expired']) assert.ok(!LIVE_SUBSCRIPTION.has(s));
});
test('sign-up stays closed until everything is set', () => {
  assert.equal(BUSINESS_PRICE_LABEL, 'AED 299');
  const env = { DEALER_SIGNUP_ENABLED: 'true', STRIPE_PRICE_BUSINESS: 'p' };
  assert.equal(dealerSignupOpen(env), true);
  for (const k of Object.keys(env)) assert.equal(dealerSignupOpen({ ...env, [k]: undefined }), false);
});
