import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periodBounds, FREE_ALLOWANCE, PREMIUM_FAIR_USE } from '../lib/premium';
import { estimateCostUsd } from '../lib/ai-models';

test('month starts at midnight UAE time on the 1st', () => {
  // 31 Dec 21:30 UTC is already 1 Jan 01:30 in the UAE.
  const { start, resetsAt } = periodBounds('month', new Date('2026-12-31T21:30:00Z'));
  assert.equal(start.toISOString(), '2026-12-31T20:00:00.000Z');
  assert.equal(resetsAt.toISOString(), '2027-01-31T20:00:00.000Z');
});

test('day resets at midnight UAE time', () => {
  const { start, resetsAt } = periodBounds('day', new Date('2026-12-17T19:59:00Z'));
  assert.equal(start.toISOString(), '2026-12-16T20:00:00.000Z');
  assert.equal(resetsAt.toISOString(), '2026-12-17T20:00:00.000Z');
});

test('Premium allows more than free for every AI feature', () => {
  for (const f of ['identify', 'pollution', 'assistant'] as const) {
    assert.equal(PREMIUM_FAIR_USE[f].per, FREE_ALLOWANCE[f].per);
    assert.ok(PREMIUM_FAIR_USE[f].count > FREE_ALLOWANCE[f].count);
  }
});

test('cost estimate prices cache reads and writes', () => {
  const c = estimateCostUsd('claude-sonnet-5-5', { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000 });
  assert.ok(Math.abs((c ?? 0) - (2 + 2.5 + 0.2)) < 1e-9);
  assert.equal(estimateCostUsd('unknown-model', { input_tokens: 1 }), null);
});
