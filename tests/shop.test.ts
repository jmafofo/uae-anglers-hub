import test from 'node:test';
import assert from 'node:assert/strict';
import { activeFilterCount, brandOptions, brandSpellings, cleanBrand, searchTerm, parseShopFilters, shopHref, shopRows, stockLabel } from '../lib/shop';

test('shop filters reject junk and survive a round trip', () => {
  const junk = parseShopFilters({ category: 'Hack', market: 'x', sort: 'drop', condition: ['new', 'bogus'], emirate: 'Paris', min: '-5', max: 'abc' });
  assert.deepEqual(junk, { q: '', category: 'All', market: 'all', sort: 'latest', conditions: ['new'], brands: [], emirate: '', min: null, max: null });
  const f = parseShopFilters({ q: ' reel ', category: 'Reel', condition: ['good', 'new'], emirate: 'Dubai', min: '500', max: '100' });
  assert.equal(f.min, 100); assert.equal(f.max, 500);
  assert.equal(shopHref(f), '/shop?q=reel&category=Reel&condition=new&condition=good&emirate=Dubai&min=100&max=500');
  assert.equal(activeFilterCount(f), 4);
  assert.equal(shopHref(parseShopFilters({ min: '', condition: undefined })), '/shop');
});
test('stock label only claims scarcity for new stock', () => {
  assert.equal(stockLabel('new', 2), 'Only 2 left'); assert.equal(stockLabel('new', 9), null);
  assert.equal(stockLabel('good', 1), null); assert.equal(stockLabel('good', 0), 'Out of stock'); assert.equal(stockLabel('new', null), null);
});
test('front-page rows need enough stock and skip thin rows', () => {
  const make = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), category: i < 4 ? 'Reel' : 'Other', created_at: `2026-11-${String(i + 1).padStart(2, '0')}` }));
  assert.deepEqual(shopRows(make(11), new Set()), []);
  const rows = shopRows(make(14), new Set(['0', '1']));
  assert.deepEqual(rows.map(r => r.title), ['New arrivals', 'Reels']);
  assert.equal(rows[0].items[0].id, '13'); assert.equal(rows[0].items.length, 10);
});

test('brand filter merges spellings and cannot inject filter syntax', () => {
  const options = brandOptions(['Shimano', 'shimano', 'Shimano', null, 'Daiwa']);
  assert.deepEqual(options.map(o => [o.label, o.count]), [['Daiwa', 1], ['Shimano', 3]]);
  const f = parseShopFilters({ brand: ['SHIMANO', 'shimano', 'x"),id.eq.(1', ''] });
  assert.deepEqual(f.brands, ['shimano', 'x id.eq. 1']);
  assert.deepEqual(brandSpellings(['shimano'], options), ['Shimano', 'shimano']);
  assert.deepEqual(brandSpellings(['gone'], options), ['gone']);
  assert.equal(activeFilterCount(f), 2);
  assert.equal(cleanBrand('  Abu   Garcia (EU), "x" '), 'Abu Garcia EU x');
  assert.doesNotMatch(searchTerm('a",is_active.eq.false),(%_*\\'), /[%_*\\",()]/);
});
