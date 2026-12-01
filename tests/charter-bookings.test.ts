import test from 'node:test';
import assert from 'node:assert/strict';
import { contactsShared, maskContacts, requestInput, timeLeft } from '../lib/charter-bookings';
test('contact details are hidden in messages before confirmation, ordinary numbers are not', () => {
  for (const s of ['call 050 123 4567', '+971-50-123-4567', '0097150 1234567', '٠٥٠١٢٣٤٥٦٧', 'me@site.com', 'me (at) site.com', 'see www.site.com/x', 'https://wa.me/971501234567']) assert.ok(maskContacts(s).includes('[hidden'), s);
  for (const s of ['We are 6 guests, AED 2,000, at 05:30', 'On 10 December 2026', 'Two kingfish of 12.5 kg']) assert.equal(maskContacts(s), s);
});
test('contacts are shared only when committed', () => { assert.equal(contactsShared('accepted'), false); assert.equal(contactsShared('confirmed'), true); assert.equal(contactsShared('cancelled'), false); });
test('the countdown never goes negative', () => { const n = Date.parse('2026-12-01T00:00Z'); assert.equal(timeLeft('2026-12-01T23:59Z', n), '23 h 59 min left'); assert.equal(timeLeft('2026-11-30T00:00Z', n), 'Time is up'); assert.equal(timeLeft(null, n), ''); });
test('requests are checked', () => { const ok = { tripId: '3f2b8a52-5c1e-4b8e-9a77-0c9d5f0c1234', date: '2026-12-10', guests: 2, key: '3f2b8a52-5c1e-4b8e-9a77-0c9d5f0c1235' }; assert.ok(requestInput.safeParse(ok).success); for (const bad of [{ date: '2026-02-30' }, { guests: 0 }, { tripId: 'x' }]) assert.ok(!requestInput.safeParse({ ...ok, ...bad }).success); });
