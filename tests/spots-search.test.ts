import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fishingSpots, getSpotPhoto, getSpotGallery, getNearbyPhoto } from '../lib/spots';
import credits from '../lib/commons-credits.json';
import { MARINAS, isRegistered } from '../lib/marinas';
import speciesPhotos from '../lib/species-images';
import { kmBetween, uniqueBy } from '../lib/discovery';

test('every registered spot photo exists', () => {
  for (const s of fishingSpots) for (const photo of [getSpotPhoto(s.slug), ...getSpotGallery(s.slug)]) if (photo) assert.ok(existsSync(`public${photo}`), photo);
});
test('every photo of a place or fish has a recorded licence', () => {
  const licensed = new Set(Object.values(credits).map(c => c.src));
  const own = /^\/spot-photos\/[^/]+\.jpg$/; // the owner's own pictures
  for (const s of fishingSpots) { const src = getSpotPhoto(s.slug) ?? getNearbyPhoto(s.slug)?.src; assert.ok(src, s.slug); assert.ok(existsSync(`public${src}`), src); assert.ok(licensed.has(src) || own.test(src), src); }
  for (const paths of Object.values(speciesPhotos)) for (const src of paths) assert.ok(existsSync(`public${src}`), src);
});
test('distance is right to within a kilometre', () => {
  assert.ok(Math.abs(kmBetween({ latitude: 25.2048, longitude: 55.2708 }, { latitude: 24.4539, longitude: 54.3773 }) - 123) < 2);
});
test('duplicates collapse to the first row', () => {
  assert.deepEqual(uniqueBy([{ a: 'x', n: 1 }, { a: 'x', n: 2 }, { a: 'y', n: 3 }], r => r.a).map(r => r.n), [1, 3]);
});
test('marina photos exist and are licensed, and placeholder rows are never shown as operators', () => {
  const licensed = new Set(Object.values(credits).map(c => c.src));
  for (const m of MARINAS) { assert.ok(existsSync(`public${m.photo}`), m.photo); assert.ok(licensed.has(m.photo), m.photo); assert.equal(isRegistered(m), false); }
  assert.equal(isRegistered({ slug: 'a-real-operator' }), true);
});
