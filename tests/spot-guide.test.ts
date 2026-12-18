import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSpotTranslations, rowToSpot, walkMetres, isBoatSpot } from '../lib/spot-guide';
import { readFileSync } from 'node:fs';
import { fishingSpots } from '../lib/spots';

test('an approved angler spot becomes a guide spot', () => {
  const s = rowToSpot({
    slug: 'al-hamra-breakwater', name: 'Al Hamra breakwater', emirate: 'Ras Al Khaimah', center_lat: '25.69', center_lon: '55.78',
    access_type: 'Shore/Breakwater', default_species: ['Queenfish', ''], default_access: 'Park by the gate', best_time: null,
    facilities: null, description: null, photo_url: 'http://insecure.example/p.jpg', translations: { ar: { access: 'اركن عند البوابة' } },
  });
  assert.equal(s.community, true);
  assert.equal(s.latitude, 25.69);
  assert.deepEqual(s.species, ['Queenfish']);
  assert.equal(s.photoUrl, null, 'only https photos');
  assert.ok(s.description && s.description.length > 20, 'a description is written when the angler gave none');
  assert.equal(s.translations?.ar?.access, 'اركن عند البوابة');
  assert.equal(s.emirate, 'Ras Al Khaimah');
});

test('spot translations: bad entries and Persian Gulf wording are dropped', () => {
  const t = parseSpotTranslations('```json\n{"ar":{"description":"مكان رائع على الخليج العربي"},"ru":{"description":"Персидский залив рядом"},"xx":{"description":"nope"},"zh":{"access":7}}\n```');
  assert.ok(t.ar?.description);
  assert.equal(t.ru, undefined);
  assert.equal(Object.keys(t).length, 1);
  assert.deepEqual(parseSpotTranslations('not json'), {});
});

test('spot pages send people to Ocean Sentinel, never to a maps app', () => {
  for (const f of ['app/spots/[slug]/page.tsx', 'app/spots/map/SpotsMapClient.tsx', 'components/NavigateNote.tsx']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /google\.com\/maps|maps\.apple\.com|waze\.com/i, f);
  }
});

test('walk from parking is rounded for reading', () => {
  const spot = { latitude: 25.2, longitude: 55.27 };
  const m = walkMetres(spot, { latitude: 25.2027, longitude: 55.27, kind: 'parking' });
  assert.ok(m >= 250 && m <= 350 && m % 50 === 0, String(m));
});

test('boat spots are told apart from shore spots', () => {
  assert.equal(isBoatSpot('Deep Sea/Offshore'), true);
  assert.equal(isBoatSpot('Shore/Boat'), false);
  assert.equal(isBoatSpot('Shore'), false);
  assert.equal(isBoatSpot('Boat'), true);
  // Every guide spot reached only by charter is a boat spot.
  assert.ok(fishingSpots.filter(s => isBoatSpot(s.accessType)).length > 0);
});
