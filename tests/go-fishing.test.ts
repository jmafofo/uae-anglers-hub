import test from 'node:test';
import assert from 'node:assert/strict';
import { pickAlerts, forecastKey, caughtNearby, type Follow } from '../lib/go-fishing';
import type { BiteDay } from '../lib/bite-index';

const day = (date: string, score: number, windows = true): BiteDay => ({
  date, score, label: score >= 78 ? 'Excellent' : score >= 62 ? 'Good' : 'Fair',
  moon: { phase: 'Full moon', illumination: 99 }, tides: { high: ['05:00'], low: ['11:00'] },
  best: windows ? [{ start: '16:00', end: '18:00', score: score + 8, reasons: ['Tide running', 'Dusk'] }] : [], unsafeHours: 0, seaUnknownHours: 0,
});
const f = (id: string, user: string, lat: number, sent: string | null = null): Follow =>
  ({ id, user_id: user, spot_key: `spot-${id}`, name: `Spot ${id}`, latitude: lat, longitude: 55.3, last_sent_for: sent });

test('each angler gets one alert, for their best followed spot', () => {
  const fc = new Map([[forecastKey(25.1, 55.3), [day('2026-12-12', 76)]], [forecastKey(25.4, 55.3), [day('2026-12-12', 81)]]]);
  const alerts = pickAlerts([f('a', 'u1', 25.1), f('b', 'u1', 25.4), f('c', 'u2', 25.1)], fc, '2026-12-12');
  assert.equal(alerts.length, 2);
  const u1 = alerts.find(a => a.userId === 'u1')!;
  assert.equal(u1.followId, 'b');
  assert.match(u1.title, /Spot b/);
  assert.match(u1.body, /81 \(Excellent\)\. Best 16:00–18:00, tide running and dusk\./);
});

test('no alert for weak days, days without a safe window, or an angler already told', () => {
  const fc = new Map([[forecastKey(25.1, 55.3), [day('2026-12-12', 60)]], [forecastKey(25.4, 55.3), [day('2026-12-12', 90, false)]], [forecastKey(25.7, 55.3), [day('2026-12-12', 90)]]]);
  const follows = [f('a', 'u1', 25.1), f('b', 'u2', 25.4), f('c', 'u3', 25.7, '2026-12-12'), f('d', 'u3', 25.7)];
  assert.deepEqual(pickAlerts(follows, fc, '2026-12-12'), []);
});

test('alerts name what was caught near the spot this week', () => {
  const fc = new Map([[forecastKey(25.1, 55.3), [day('2026-12-12', 80)]]]);
  const recent = [
    { species: 'Kingfish', latitude: 25.11, longitude: 55.31 },
    { species: 'Hammour', latitude: 25.12, longitude: 55.3 },
    { species: 'Kingfish', latitude: 25.1, longitude: 55.29 },
    { species: 'Barracuda', latitude: 26.0, longitude: 56.0 },
    { species: 'Unknown', latitude: 25.1, longitude: 55.3 },
  ];
  const [a] = pickAlerts([f('a', 'u1', 25.1)], fc, '2026-12-12', recent);
  assert.match(a.body, /Caught nearby this week: Kingfish, Hammour\.$/);
  assert.deepEqual(caughtNearby(recent, 30, 50), []);
});
