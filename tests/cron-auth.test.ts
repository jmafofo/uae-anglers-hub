import test from 'node:test';
import assert from 'node:assert/strict';
import { isCronRequest } from '../lib/cron-auth';
test('scheduled jobs run only with the exact secret, and never without one', () => {
  const s = 'a-long-random-secret-value';
  assert.equal(isCronRequest(`Bearer ${s}`, s), true);
  for (const [a, x] of [[null, s], ['', s], [s, s], ['Bearer ', s], ['Bearer wrong', s], [`Bearer ${s}x`, s], [`bearer ${s}`, s], ['Bearer ', ''], ['Bearer undefined', undefined], [null, undefined], ['Bearer short', 'short']] as const) assert.equal(isCronRequest(a, x), false, `${a} / ${x}`);
});
