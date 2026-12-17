import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { seaSummary, type SeaHour } from '../lib/sea-data';

const h = (wave: number | null, sst: number | null, current: number | null): SeaHour => ({ wave, swell: 0.24, period: 5.6, sst, current });

describe('seaSummary', () => {
  const hours = new Map<string, SeaHour>([
    ['2026-12-18T10:00', h(0.4, 22.6, 0.2)],
    ['2026-12-18T11:00', h(0.66, 23.1, 0.55)],
    ['2026-12-18T12:00', h(1.04, null, null)],
    ['2026-12-19T00:00', h(null, 22.0, 0.3)],
  ]);
  it('takes the hour that contains now, rounded', () => {
    assert.deepEqual(seaSummary(hours, '2026-12-18T10:37').now, { time: '2026-12-18T10:00', wave: 0.4, swell: 0.2, period: 6, sst: 23, current: 0.2 });
  });
  it('moves on to the next hour once it has passed', () => {
    assert.equal(seaSummary(hours, '2026-12-18T11:05').now?.time, '2026-12-18T11:00');
    assert.equal(seaSummary(hours, '2026-12-18T09:20').now?.time, '2026-12-18T10:00');
  });
  it('summarises each day and skips missing values', () => {
    const { days } = seaSummary(hours, '2026-12-18T10:00');
    assert.deepEqual(days['2026-12-18'], { waveMax: 1, currentMax: 0.6, sst: 23 });
    assert.deepEqual(days['2026-12-19'], { waveMax: null, currentMax: 0.3, sst: 22 });
  });
  it('gives no "now" when the forecast has run out', () => {
    assert.equal(seaSummary(hours, '2026-12-20T00:00').now, null);
  });
});
