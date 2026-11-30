import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fishingSpots, getSpotPhoto, getSpotGallery, isConfirmed, satelliteImage } from '../lib/spots';
import { kmBetween, uniqueBy } from '../lib/discovery';

test('every registered spot photo exists', () => {
  for (const s of fishingSpots) for (const photo of [getSpotPhoto(s.slug), ...getSpotGallery(s.slug)]) if (photo) assert.ok(existsSync(`public${photo}`), photo);
});
test('satellite view is centred on the spot', () => {
  const spot = fishingSpots.find(s => isConfirmed(s.slug))!;
  const [w, s, e, n] = new URL(satelliteImage(spot)).searchParams.get('bbox')!.split(',').map(Number);
  assert.ok(Math.abs((w + e) / 2 - spot.longitude) < 1e-4 && Math.abs((s + n) / 2 - spot.latitude) < 1e-4);
});
test('distance is right to within a kilometre', () => {
  assert.ok(Math.abs(kmBetween({ latitude: 25.2048, longitude: 55.2708 }, { latitude: 24.4539, longitude: 54.3773 }) - 123) < 2);
});
test('duplicates collapse to the first row', () => {
  assert.deepEqual(uniqueBy([{ a: 'x', n: 1 }, { a: 'x', n: 2 }, { a: 'y', n: 3 }], r => r.a).map(r => r.n), [1, 3]);
});
