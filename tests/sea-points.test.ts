import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fishingSpots } from '../lib/spots';

test('the sea-data job covers every spot in the guide (run: npx tsx scripts/sea/gen-points.ts)', () => {
  const pts = JSON.parse(readFileSync(new URL('../scripts/sea/points.json', import.meta.url), 'utf8')) as { spot: string; lat: number; lon: number }[];
  assert.deepEqual(pts.map(p => [p.spot, p.lat, p.lon]).sort(), fishingSpots.map(s => [s.slug, s.latitude, s.longitude]).sort());
});
