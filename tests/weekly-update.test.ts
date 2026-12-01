import test from 'node:test';
import assert from 'node:assert/strict';
import { moonPhases } from '../lib/moon';
import { buildIssue, isOfficial, renderIssue, weekStartFor, type Place } from '../lib/weekly-update';
import { groupRules } from '../lib/fishing-rules';
import { fishingReleases } from '../lib/weekly-sources';

// US Naval Observatory, UTC.
const USNO = [['Full moon', '2026-11-24T14:53Z'], ['Last quarter', '2026-12-01T06:08Z'], ['New moon', '2026-12-09T00:52Z'], ['First quarter', '2026-12-17T05:42Z'], ['Full moon', '2026-12-24T01:28Z'], ['Last quarter', '2026-12-30T18:59Z'], ['New moon', '2027-01-07T20:24Z'], ['First quarter', '2027-01-15T20:34Z'], ['Full moon', '2027-01-22T12:17Z'], ['Last quarter', '2027-01-29T10:55Z'], ['New moon', '2027-02-06T15:56Z'], ['First quarter', '2027-02-14T07:58Z'], ['Full moon', '2027-02-20T23:23Z'], ['Last quarter', '2027-02-28T05:16Z']] as const;
test('moon phases match the US Naval Observatory to within five minutes', () => {
  const got = moonPhases(new Date('2026-11-20Z'), new Date('2027-03-01Z'));
  assert.deepEqual(got.map(p => p.name), USNO.map(u => u[0]));
  got.forEach((p, i) => assert.ok(Math.abs(p.at.getTime() - Date.parse(USNO[i][1])) < 5 * 60e3, `${p.name} ${p.at.toISOString()} ${USNO[i][1]}`));
});
test('the week starts on Friday in UAE time', () => {
  assert.equal(weekStartFor(new Date('2026-12-03T12:00Z')), '2026-12-04');
  assert.equal(weekStartFor(new Date('2026-12-03T21:00Z')), '2026-12-04'); // already Friday in the UAE
  assert.equal(weekStartFor(new Date('2026-12-04T21:00Z')), '2026-12-11');
});
const place = (coast: 'gulf' | 'oman', name: string, waves: number[], from = '2026-12-11', p = (_: number) => 1015): Place => ({ name, coast, days: waves.map((wave, i) => ({ date: new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10), wind: 10, gust: 20, wave, pressure: p(i) })) });
const calm = [.2, .2, .2, .2, .2, .2, .2];
test('a quiet week sends nothing; news, a main moon phase or changing weather does', () => {
  assert.equal(buildIssue('2026-12-11', 'both', [place('gulf', 'Dubai', calm)], []).notable, false);
  assert.equal(buildIssue('2026-12-11', 'both', [], []).notable, false);
  assert.equal(buildIssue('2026-12-11', 'both', [place('gulf', 'Dubai', [.2, .2, 1.2, .2, .2, .2, .2])], []).notable, true);
  assert.equal(buildIssue('2026-12-04', 'both', [place('gulf', 'Dubai', calm, '2026-12-04')], []).notable, true); // new moon 9 Dec
  assert.equal(buildIssue('2026-12-11', 'both', [place('gulf', 'Dubai', calm, '2026-12-11', i => i < 3 ? 1018 : 1012)], []).notable, true);
  assert.equal(buildIssue('2026-12-11', 'both', [], [{ headline: 'x', summary: null, url: 'https://ead.gov.ae/x', source: 'EAD' }]).notable, true);
});
test('each coast sees its own forecast, and a moon phase is dated in UAE time', () => {
  const places = [place('gulf', 'Dubai', [.2, 1.2, .2, .2, .2, .2, .2]), place('oman', 'Fujairah', calm)];
  assert.deepEqual(buildIssue('2026-12-11', 'oman', places, []).weather.map(w => w.title), ['Fujairah']);
  assert.equal(buildIssue('2026-12-11', 'oman', places, []).notable, false);
  assert.match(buildIssue('2026-12-18', 'both', [], []).subject, /Full moon Thu,? 24 Dec/);
  const jan = buildIssue('2027-01-01', 'both', [], []); // 20:24 UTC on 7 Jan is after midnight in the UAE
  assert.equal(jan.moon.some(m => m.title.startsWith('New moon')), false);
});
test('only https links on official sites count as rule changes', () => {
  for (const u of ['https://www.ead.gov.ae/en/x', 'https://www.mediaoffice.abudhabi/en/environment/x']) assert.equal(isOfficial(u), true);
  for (const u of ['http://www.ead.gov.ae/x', 'https://ead.gov.ae.evil.com/x', 'https://notead.gov.ae/x', 'https://ead.gov.ae@evil.com/', 'javascript:1', null]) assert.equal(isOfficial(u), false, String(u));
});
test('the email escapes content and always offers a way out', () => {
  const i = buildIssue('2026-12-11', 'both', [], [{ headline: '<script>x</script>', summary: 'a & b', url: 'https://ead.gov.ae/x', source: 'EAD' }]);
  const { html, text } = renderIssue(i, 'https://uaeangler.com/weekly-updates/unsubscribe?u=1');
  assert.ok(!html.includes('<script>') && html.includes('&lt;script&gt;'));
  assert.ok(html.includes('unsubscribe?u=1') && text.includes('unsubscribe?u=1'));
});
test('finds fishing releases and ignores other environment news', () => {
  assert.deepEqual(fishingReleases('<a href="/en/environment/ead-extends-fixed-gear-fishing-season/"><a href="/en/environment/ead-extends-fixed-gear-fishing-season/"><a href="/en/environment/frontier25-methane/">'), ['https://www.mediaoffice.abudhabi/en/environment/ead-extends-fixed-gear-fishing-season/']);
});

test('the invitation offers both answers, and ordinary issues do not', () => {
  const i = buildIssue('2026-12-04', 'both', [], []);
  const { html, text } = renderIssue(i, 'https://x/no', { yes: 'https://x/c?u=1&a=yes', no: 'https://x/c?u=1&a=no' });
  for (const s of ['a=yes', 'a=no', 'Unsubscribe']) assert.ok(html.includes(s), s);
  assert.ok(text.includes('a=yes') && !html.includes('You asked for this'));
  assert.ok(!renderIssue(i, 'https://x/u').html.includes('Yes, send it weekly'));
});
test('rules group by place, country first, and expire on their end date', () => {
  const r = (title: string, emirate: string | null, until: string | null = null) => ({ id: title, title, description: null, authority: null, emirate, legal_ref: null, source_url: null, effective_until: until });
  const rules = [r('d', 'Dubai'), r('all', null), r('badah', 'Abu Dhabi', '2026-12-31')];
  assert.deepEqual(groupRules(rules, '2026-12-31').map(g => g[0]), ['Everywhere in the UAE', 'Abu Dhabi', 'Dubai']);
  assert.deepEqual(groupRules(rules, '2027-01-01').map(g => g[0]), ['Everywhere in the UAE', 'Dubai']);
});
