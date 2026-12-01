import test from 'node:test';
import assert from 'node:assert/strict';
import { missingForBoat, hasDoc, type Doc } from '../lib/charter-portal';
import { currentLicence, licenceInput, type Licence } from '../lib/dealer-licence';
const d = (kind: Doc['kind'], charter_id: string | null, status: Doc['status'] = 'pending', expires_on = '2027-01-01'): Doc => ({ id: 'x', kind, charter_id, status, expires_on, note: null });
test('a boat needs its own navigation certificate, insurance, safe manning document and captain’s licence', () => {
  const t = '2026-12-01';
  assert.deepEqual(missingForBoat([], 'b1', t), ['Navigation certificate', 'Insurance', 'Safe manning document', 'Captain’s licence']);
  assert.deepEqual(missingForBoat([d('navigation', 'b1'), d('insurance', 'b2'), d('safe_manning', 'b1', 'rejected')], 'b1', t), ['Insurance', 'Safe manning document', 'Captain’s licence']);
  assert.deepEqual(missingForBoat([d('navigation', 'b1'), d('insurance', 'b1', 'approved'), d('safe_manning', 'b1', 'approved', '2026-11-30')], 'b1', t), ['Safe manning document', 'Captain’s licence']);
  assert.equal(hasDoc([d('trade_licence', null)], 'trade_licence', null, t), true); assert.equal(hasDoc([d('trade_licence', null)], 'trade_licence', null, t, true), false);
});
test('a dealer must declare the goods, and an expired licence does not count', () => {
  const ok = { businessName: 'Shop', licenceNo: 'CN-1', activities: 'Fishing tackle trading', goods: ['Rod'], declared: 'on', expires: '2027-01-01' };
  assert.ok(licenceInput.safeParse(ok).success);
  for (const bad of [{ goods: [] }, { goods: ['Guns'] }, { goods: ['Rod', 'Rod'] }, { declared: null }, { activities: '' }, { expires: 'soon' }]) assert.ok(!licenceInput.safeParse({ ...ok, ...bad }).success, JSON.stringify(bad));
  const l = { status: 'approved', expires_on: '2026-11-30' } as Licence;
  assert.equal(currentLicence([l], '2026-12-01'), null); assert.ok(currentLicence([{ ...l, expires_on: '2026-12-01' }], '2026-12-01'));
});
