import test from 'node:test';
import assert from 'node:assert/strict';
import { cancellationSplit, daysBefore, depositSplit, fileKind, operatorAction, slugify } from '../lib/charter-portal';
test('a 25% deposit keeps 10% of the trip price and passes on the rest', () => {
  assert.deepEqual(depositSplit(200000), { deposit: 50000, commission: 20000, toOperator: 30000, onTheDay: 150000 });
  assert.deepEqual(depositSplit(200000, 40), { deposit: 80000, commission: 20000, toOperator: 60000, onTheDay: 120000 });
  for (const p of [10001, 33333, 99999]) { const s = depositSplit(p); assert.equal(s.commission + s.toOperator + s.onTheDay, p); assert.ok(s.toOperator > 0); }
  for (const bad of [24, 41, 25.5, NaN]) assert.throws(() => depositSplit(1000, bad));
  assert.throws(() => depositSplit(0));
});
test('files are judged by their bytes', () => {
  assert.equal(fileKind(new TextEncoder().encode('%PDF-1.7')), 'application/pdf');
  assert.equal(fileKind(new Uint8Array([0xff, 0xd8, 0xff, 0])), 'image/jpeg');
  assert.equal(fileKind(new TextEncoder().encode('<html><script>')), null);
  assert.equal(fileKind(new Uint8Array()), null);
});
test('operator input is checked', () => {
  const p = operatorAction.safeParse({ action: 'profile', businessName: 'A Co', contactName: 'Sam', phone: '+971 50 123 4567', tradeLicenceNo: 'CN-1' });
  assert.ok(p.success && p.data.action === 'profile' && p.data.phone === '+971501234567');
  assert.ok(!operatorAction.safeParse({ action: 'profile', businessName: 'A Co', contactName: 'Sam', phone: '0501234567', tradeLicenceNo: 'CN-1' }).success);
  const id = '3f2b8a52-5c1e-4b8e-9a77-0c9d5f0c1234';
  assert.ok(!operatorAction.safeParse({ action: 'block', boatId: id, from: '2026-12-10', to: '2026-12-09' }).success);
  assert.ok(!operatorAction.safeParse({ action: 'boatStatus', id, status: 'approved' }).success);
  assert.equal(slugify('  Sea Star II! '), 'sea-star-ii');
});

test('cancellations follow the three-day rules, and the deposit always adds up', () => {
  const c = (d: number) => cancellationSplit(200000, 25, { by: 'guest', daysBefore: d });
  for (const d of [3, 4, 30]) assert.deepEqual(c(d), { guestBack: 50000, operatorKeeps: 0, platformKeeps: 0 });
  assert.deepEqual(c(2), { guestBack: 25000, operatorKeeps: 25000, platformKeeps: 0 });
  for (const d of [1, 0, -1]) assert.deepEqual(c(d), { guestBack: 0, operatorKeeps: 30000, platformKeeps: 20000 });
  assert.equal(cancellationSplit(200000, 25, { by: 'operator' }).guestBack, 50000);
  for (const price of [10001, 33333, 99999]) for (const d of [0, 2, 3]) { const x = cancellationSplit(price, 25, { by: 'guest', daysBefore: d }); assert.equal(x.guestBack + x.operatorKeeps + x.platformKeeps, depositSplit(price).deposit); }
});
test('days are counted by the UAE calendar', () => {
  const trip = new Date('2026-12-10T05:00+04:00');
  assert.equal(daysBefore(new Date('2026-12-07T23:59+04:00'), trip), 3);
  assert.equal(daysBefore(new Date('2026-12-08T00:01+04:00'), trip), 2);
  assert.equal(daysBefore(new Date('2026-12-09T23:59+04:00'), trip), 1);
});
