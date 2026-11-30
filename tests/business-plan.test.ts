import test from 'node:test';
import assert from 'node:assert/strict';
import { BUSINESS_TOTAL_LABEL, LIVE_SUBSCRIPTION, businessPriceProblem, dealerSignupOpen, vatRateProblem } from '../lib/business-plan';
const good = { active: true, tax_behavior: 'exclusive', currency: 'aed', unit_amount: 29900, type: 'recurring', recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' } };
test('only the advertised AED 299 monthly price can be charged', () => {
  assert.equal(businessPriceProblem(good), null);
  const r = good.recurring;
  for (const bad of [{ active: false }, { tax_behavior: 'inclusive' }, { currency: 'usd' }, { unit_amount: 79900 }, { unit_amount: null }, { type: 'one_time', recurring: null }, { recurring: { ...r, interval: 'year' } }, { recurring: { ...r, interval_count: 3 } }, { recurring: { ...r, usage_type: 'metered' } }]) assert.ok(businessPriceProblem({ ...good, ...bad }), JSON.stringify(bad));
});
test('a second subscription is blocked while one could still bill', () => {
  for (const s of ['active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete']) assert.ok(LIVE_SUBSCRIPTION.has(s));
  for (const s of ['canceled', 'incomplete_expired']) assert.ok(!LIVE_SUBSCRIPTION.has(s));
});
test('VAT is added on top, and sign-up stays closed until everything is set', () => {
  assert.equal(BUSINESS_TOTAL_LABEL, 'AED 313.95');
  const vat = { active: true, inclusive: false, percentage: 5, country: 'AE' };
  assert.equal(vatRateProblem(vat), null);
  for (const bad of [{ active: false }, { inclusive: true }, { percentage: 20 }, { country: 'GB' }, { country: null }]) assert.ok(vatRateProblem({ ...vat, ...bad }));
  const env = { DEALER_SIGNUP_ENABLED: 'true', STRIPE_PRICE_BUSINESS: 'p', STRIPE_TAX_RATE_UAE_VAT: 't' };
  assert.equal(dealerSignupOpen(env), true);
  for (const k of Object.keys(env)) assert.equal(dealerSignupOpen({ ...env, [k]: undefined }), false);
});
