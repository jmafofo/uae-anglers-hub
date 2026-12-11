import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alreadyReported, clusterCentre, discoveryKind, findKnownSpecies, looksLikeNewSpot, nearestPlace, discoveredToFishSpecies, provisionalSpecies, speciesSlug, parseSpeciesTranslations, discoveredText } from '../lib/field-data';
import { fishSpecies } from '../lib/species';

const now = Date.parse('2026-12-11T12:00:00Z');
const day = 86400000;
const iso = (t: number) => new Date(t).toISOString();

test('nearest spot within 2 km, none beyond', () => {
  const places = [{ slug: 'a', name: 'A', latitude: 25.2, longitude: 55.27 }, { slug: 'b', name: 'B', latitude: 25.21, longitude: 55.27 }];
  assert.equal(nearestPlace({ latitude: 25.208, longitude: 55.27 }, places)?.slug, 'b');
  assert.equal(nearestPlace({ latitude: 25.3, longitude: 55.27 }, places), null); // about 10 km away
});

test('a new spot needs 3 recent catches by 2 different anglers within 500 m', () => {
  const p = { latitude: 24.5, longitude: 54.4 };
  const c = (user: string, dLat: number, age: number) => ({ user_id: user, latitude: 24.5 + dLat, longitude: 54.4, caught_at: iso(now - age * day) });
  assert.equal(looksLikeNewSpot(p, [c('u1', 0, 1), c('u1', 0.001, 2), c('u2', 0.002, 3)], now), true);
  assert.equal(looksLikeNewSpot(p, [c('u1', 0, 1), c('u1', 0.001, 2), c('u1', 0.002, 3)], now), false, 'one angler is not enough');
  assert.equal(looksLikeNewSpot(p, [c('u1', 0, 1), c('u2', 0.001, 2)], now), false, 'two catches are not enough');
  assert.equal(looksLikeNewSpot(p, [c('u1', 0, 1), c('u1', 0.001, 2), c('u2', 0.02, 3)], now), false, 'a catch 2 km away does not count');
  assert.equal(looksLikeNewSpot(p, [c('u1', 0, 1), c('u1', 0.001, 2), c('u2', 0.002, 120)], now), false, 'old catches do not count');
});

test('the cluster centre is rounded so no single catch is given away', () => {
  const centre = clusterCentre({ latitude: 24.50012, longitude: 54.40034 }, [{ latitude: 24.50012, longitude: 54.40034 }, { latitude: 24.50028, longitude: 54.40071 }]);
  assert.deepEqual(centre, { latitude: 24.5, longitude: 54.401 });
});

test('a listed fish is found by scientific name, then by any of its names', () => {
  const hammour = fishSpecies.find(s => s.slug === 'hammour')!;
  assert.equal(findKnownSpecies(fishSpecies, 'whatever', hammour.scientificName)?.slug, 'hammour');
  assert.equal(findKnownSpecies(fishSpecies, hammour.name, null)?.slug, 'hammour');
  assert.equal(findKnownSpecies(fishSpecies, 'Nile Tilapia', 'Oreochromis niloticus'), undefined);
});

test('what gets reported', () => {
  assert.equal(discoveryKind(false, 'native', 0.8), 'new_to_database');
  assert.equal(discoveryKind(false, 'unknown', 0.7), 'new_to_database');
  assert.equal(discoveryKind(false, 'introduced', 0.7), 'possible_invasive');
  assert.equal(discoveryKind(false, 'not_expected', 0.7), 'possible_invasive');
  assert.equal(discoveryKind(true, 'introduced', 0.9), 'possible_invasive', 'a listed fish that should not be here');
  assert.equal(discoveryKind(true, 'native', 0.9), null);
  assert.equal(discoveryKind(true, 'not_expected', 0.9), null, 'a listed UAE fish is never called invasive on a guess');
  assert.equal(discoveryKind(false, 'native', 0.5), null, 'not sure enough');
});

test('the same angler reporting the same fish within 24 hours is one report', () => {
  const reports = [{ scientific_name: 'Oreochromis niloticus', created_at: iso(now - 3 * 3600000) }];
  assert.equal(alreadyReported(reports, 'oreochromis  niloticus', now), true);
  assert.equal(alreadyReported(reports, 'Oreochromis niloticus', now + day), false);
  assert.equal(alreadyReported(reports, 'Pterois miles', now), false);
});

test('discovered and provisional species have the shape the guide and app expect', () => {
  const d = discoveredToFishSpecies({ slug: 'nile-tilapia', name: 'Nile Tilapia', scientific_name: 'Oreochromis niloticus', family: 'Cichlidae', status: 'introduced', description: 'x', photo_url: null, first_seen_at: iso(now), emirate: null });
  assert.equal(d.discovered, true); assert.equal(d.status, 'introduced'); assert.deepEqual(d.funFacts, []); assert.equal(d.localName, '');
  const p = provisionalSpecies('Nile Tilapia', 'Oreochromis niloticus', null);
  assert.equal(p.slug, 'nile-tilapia'); assert.equal(p.provisional, true);
  assert.equal(speciesSlug("Al's Fish (juvenile)"), 'al-s-fish-juvenile');
});

test('species translations: only well-formed entries are kept', () => {
  const good = { name: 'سمكة الأسد', description: 'سمكة سامة الأشواك تعيش في شعاب خليج عُمان.' };
  const out = parseSpeciesTranslations({
    ar: good,
    hi: { name: 'L', description: 'too short name is dropped' },          // name too short
    ur: { name: 'نام', description: 42 },                                  // not a string
    ml: 'not an object',
    xx: good,                                                              // unknown language
    fa: { name: 'ماهی', description: 'در آب‌های خلیج فارس زندگی می‌کند و ...' }, // banned Gulf name
    ru: { name: 'Рыба-лев', description: 'Обитает в Персидском заливе и Оманском заливе.' }, // banned Gulf name (Russian)
    zh: { name: '狮子鱼', description: '一种鳍刺有毒的珊瑚礁鱼类，生活在阿曼湾。' },
  });
  assert.deepEqual(Object.keys(out).sort(), ['ar', 'zh']);
  assert.deepEqual(out.ar, good);
});

test('species translations: model text with code fences parses; junk gives {}', () => {
  const text = '```json\n{"zh":{"name":"狮子鱼","description":"一种鳍刺有毒的珊瑚礁鱼类。来自阿曼湾。"}}\n```';
  assert.equal(parseSpeciesTranslations(text).zh?.name, '狮子鱼');
  assert.deepEqual(parseSpeciesTranslations('Sorry, I cannot help'), {});
  assert.deepEqual(parseSpeciesTranslations(null), {});
  assert.deepEqual(parseSpeciesTranslations(['ar']), {});
  assert.deepEqual(parseSpeciesTranslations({ en: { name: 'Lionfish', description: 'English is not a translation.' } }), {});
});

test('discovered species text: translation when present, English otherwise', () => {
  const s = { name: 'Lionfish', description: 'A venomous reef fish.', translations: { ar: { name: 'سمكة الأسد', description: 'سمكة شعاب سامة.' } } };
  assert.deepEqual(discoveredText(s, 'ar'), { name: 'سمكة الأسد', description: 'سمكة شعاب سامة.', translated: true });
  assert.deepEqual(discoveredText(s, 'ru'), { name: 'Lionfish', description: 'A venomous reef fish.', translated: false });
  assert.deepEqual(discoveredText(s, 'en'), { name: 'Lionfish', description: 'A venomous reef fish.', translated: false });
});
