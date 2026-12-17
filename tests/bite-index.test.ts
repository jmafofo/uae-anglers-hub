import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDays, moonPhaseName, solunarEvents, type Hour } from '../lib/bite-index';
import { moonPhases } from '../lib/moon';

const LAT = 25.27, LON = 55.26;
const at = (local: string) => Date.parse(`${local}:00+04:00`);

function day(date: string, opts: { wind?: number; wave?: number; flat?: boolean } = {}): Hour[] {
  return Array.from({ length: 24 }, (_, h) => {
    const time = `${date}T${String(h).padStart(2, '0')}:00`;
    return { time, ms: at(time), seaLevel: opts.flat ? 0.5 : Math.sin((2 * Math.PI * h) / 12.4), wave: opts.wave ?? 0.4, wind: opts.wind ?? 12, pressure: 1015 - h * 0.2 };
  });
}
const sun = (date: string) => [{ date, rise: at(`${date}T06:55`), set: at(`${date}T17:35`) }];

test('moon phase names agree with the moon calendar', () => {
  for (const p of moonPhases(new Date('2026-12-01'), new Date('2027-03-01'))) assert.equal(moonPhaseName(p.at.getTime()), p.name);
});

test('each day has one moonrise, one moonset, and the moon overhead and underfoot about 12 hours apart', () => {
  const ev = solunarEvents(at('2026-12-10T00:00'), at('2026-12-11T00:00'), LAT, LON);
  for (const k of ['Moonrise', 'Moonset', 'Moon overhead', 'Moon underfoot']) assert.equal(ev.filter(e => e.kind === k).length, 1, k);
  const over = ev.find(e => e.kind === 'Moon overhead')!.ms, under = ev.find(e => e.kind === 'Moon underfoot')!.ms;
  assert.ok(Math.abs(Math.abs(over - under) / 3_600_000 - 12.4) < 0.6);
});

test('a running tide scores higher than slack water', () => {
  const [moving] = buildDays(day('2026-12-12'), sun('2026-12-12'), LAT, LON);
  const [slack] = buildDays(day('2026-12-12', { flat: true }), sun('2026-12-12'), LAT, LON);
  assert.ok(moving.score > slack.score);
  assert.ok(moving.best.length > 0 && moving.best.every(w => w.start < w.end));
});

test('rough weather is marked unsafe and gets no best window', () => {
  const [rough] = buildDays(day('2026-12-12', { wind: 45, wave: 2.5 }), sun('2026-12-12'), LAT, LON);
  assert.equal(rough.unsafeHours, 24);
  assert.equal(rough.best.length, 0);
  assert.equal(rough.label, 'Poor');
});

test('tide turns are found', () => {
  const [d] = buildDays(day('2026-12-12'), sun('2026-12-12'), LAT, LON);
  assert.equal(d.tides.high.length, 2);
  assert.equal(d.tides.low.length, 2);
});

test('an hour with no wind forecast is never shown as safe', () => {
  const hours = day('2026-12-12').map(h => ({ ...h, wind: null, wave: null }));
  const [d] = buildDays(hours, sun('2026-12-12'), LAT, LON);
  assert.equal(d.unsafeHours, 24);
  assert.equal(d.best.length, 0);
});

test('missing waves alone fall back to the wind', () => {
  const calm = day('2026-12-12').map(h => ({ ...h, wave: null }));
  const [ok] = buildDays(calm, sun('2026-12-12'), LAT, LON);
  assert.equal(ok.unsafeHours, 0);
  const windy = day('2026-12-12', { wind: 45 }).map(h => ({ ...h, wave: null }));
  const [rough] = buildDays(windy, sun('2026-12-12'), LAT, LON);
  assert.equal(rough.unsafeHours, 24);
});

test('when the sea forecast fails, no hour is safe and the day says sea state unknown, not rough', () => {
  const hours = day('2026-12-12', { wind: 8 }).map(h => ({ ...h, wave: null, seaLevel: null, seaUnknown: true }));
  const [d] = buildDays(hours, sun('2026-12-12'), LAT, LON);
  assert.equal(d.best.length, 0);
  assert.equal(d.seaUnknownHours, 24);
  assert.equal(d.unsafeHours, 0);
});

test('the normal twice-daily pressure swing is not reported as falling pressure', () => {
  // Two days: about 3 hPa peak-to-trough twice a day, no front.
  const hours = [...day('2026-12-12'), ...day('2026-12-13')].map(h => {
    const hr = new Date(h.ms).getUTCHours() + 4;
    return { ...h, pressure: 1014 + 1.5 * Math.cos((4 * Math.PI * (hr - 10)) / 24) };
  });
  const days = buildDays(hours, [...sun('2026-12-12'), ...sun('2026-12-13')], LAT, LON);
  for (const d of days) for (const w of d.best) assert.ok(!w.reasons.includes('Falling pressure'));
});

test('a real front (pressure 4 hPa lower than the same hour yesterday) is reported', () => {
  const hours = day('2026-12-12').map(h => ({ ...h, pressure24: -4 }));
  const [d] = buildDays(hours, sun('2026-12-12'), LAT, LON);
  assert.ok(d.best.some(w => w.reasons.includes('Falling pressure')));
});

test('tides are scored in absolute terms: a neap day scores lower than a spring day at the same spot', () => {
  const ref = 0.4; // the spot's spring-tide rate, m/h
  const spring = day('2026-12-12').map(h => ({ ...h, seaLevel: 1.0 * Math.sin((2 * Math.PI * new Date(h.ms).getUTCHours()) / 12.4) }));
  const neap = day('2026-12-12').map(h => ({ ...h, seaLevel: 0.3 * Math.sin((2 * Math.PI * new Date(h.ms).getUTCHours()) / 12.4) }));
  const [s] = buildDays(spring, sun('2026-12-12'), LAT, LON, ref);
  const [n] = buildDays(neap, sun('2026-12-12'), LAT, LON, ref);
  assert.ok(s.score > n.score, `${s.score} > ${n.score}`);
});

test('springRate takes the 95th percentile of hourly rates', async () => {
  const { springRate } = await import('../lib/bite-index');
  const levels = Array.from({ length: 24 * 21 }, (_, i) => Math.sin((2 * Math.PI * i) / 12.42));
  const r = springRate(levels)!;
  assert.ok(r > 0.45 && r <= 0.51, String(r)); // max rate of a unit sine with 12.42 h period ≈ 0.506 m/h
  assert.equal(springRate([1, 2, 3]), null);
});
