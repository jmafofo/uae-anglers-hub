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
