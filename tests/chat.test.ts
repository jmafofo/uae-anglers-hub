import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareMessage, validChoice, tallyResponses, tallyReactions, newInviteCode } from '../lib/chat';

const conv = '11111111-2222-3333-4444-555555555555';
const now = Date.parse('2026-12-12T08:00:00Z');

test('plain text needs words', () => {
  assert.deepEqual(prepareMessage({ body: '  hi  ' }, conv), { ok: true, kind: 'text', body: 'hi', attachment: null });
  assert.equal(prepareMessage({ body: '   ' }, conv).ok, false);
  assert.equal(prepareMessage({ kind: 'sticker', body: 'x' }, conv).ok, false);
});

test('a photo must be one uploaded to this chat', () => {
  const ok = prepareMessage({ kind: 'photo', attachment: { path: `${conv}/0f8fad5b-d9cb-469f-a165-70867728950e.jpg` } }, conv);
  assert.ok(ok.ok && ok.body === '📷 Photo');
  assert.equal(prepareMessage({ kind: 'photo', attachment: { path: `99999999-2222-3333-4444-555555555555/0f8fad5b-d9cb-469f-a165-70867728950e.jpg` } }, conv).ok, false);
  assert.equal(prepareMessage({ kind: 'photo', attachment: { path: `${conv}/../x.jpg` } }, conv).ok, false);
});

test('spots and locations must be in the UAE', () => {
  const s = prepareMessage({ kind: 'spot', attachment: { lat: 24.47, lon: 54.33, name: 'Corniche breakwater', slug: 'corniche' } }, conv);
  assert.ok(s.ok && s.body.includes('Corniche breakwater'));
  assert.equal(prepareMessage({ kind: 'location', attachment: { lat: 51.5, lon: -0.1 } }, conv).ok, false);
  const l = prepareMessage({ kind: 'location', attachment: { lat: 25.1234567, lon: 55.1 } }, conv);
  assert.ok(l.ok && (l.attachment as { lat: number }).lat === 25.123457);
});

test('a plan needs a title and a date within the next year', () => {
  const p = prepareMessage({ kind: 'plan', attachment: { title: 'Dawn kingfish', starts_at: '2026-12-13T01:30:00Z', spot: { lat: 25.2, lon: 55.2, name: 'Jumeirah' } } }, conv, now);
  assert.ok(p.ok);
  assert.match(p.ok ? p.body : '', /Dawn kingfish — Sun 13 Dec, 05:30 at Jumeirah/);
  assert.equal(prepareMessage({ kind: 'plan', attachment: { title: 'x', starts_at: '2029-01-01T00:00:00Z' } }, conv, now).ok, false);
  assert.equal(prepareMessage({ kind: 'plan', attachment: { title: '', starts_at: '2026-12-13T01:30:00Z' } }, conv, now).ok, false);
});

test('a poll needs 2 to 6 different answers', () => {
  assert.ok(prepareMessage({ kind: 'poll', attachment: { question: 'Where Friday?', options: ['Hameem', 'Ghantoot'] } }, conv).ok);
  assert.equal(prepareMessage({ kind: 'poll', attachment: { question: 'Where?', options: ['A', 'a'] } }, conv).ok, false);
  assert.equal(prepareMessage({ kind: 'poll', attachment: { question: 'Where?', options: ['A'] } }, conv).ok, false);
});

test('answers fit the card', () => {
  assert.ok(validChoice('plan', null, 'going'));
  assert.ok(!validChoice('plan', null, 'yes'));
  assert.ok(validChoice('poll', { options: ['a', 'b'] }, '1'));
  assert.ok(!validChoice('poll', { options: ['a', 'b'] }, '2'));
  assert.ok(!validChoice('poll', { options: ['a', 'b'] }, '01'));
  assert.ok(!validChoice('text', null, 'going'));
});

test('tallies count and know my answer', () => {
  const r = tallyResponses([{ user_id: 'a', choice: 'going' }, { user_id: 'b', choice: 'going' }, { user_id: 'c', choice: 'no' }], 'b', new Map([['a', 'Ali'], ['b', 'Bea']]));
  assert.deepEqual(r.counts, { going: 2, no: 1 });
  assert.deepEqual(r.who.going, ['Ali', 'Bea']);
  assert.equal(r.mine, 'going');
  const x = tallyReactions([{ user_id: 'a', emoji: '🎣' }, { user_id: 'b', emoji: '🎣' }, { user_id: 'b', emoji: '👍' }], 'a');
  assert.deepEqual(x[0], { emoji: '🎣', count: 2, mine: true });
});

test('invite codes are 10 unambiguous characters', () => {
  const c = newInviteCode();
  assert.match(c, /^[a-hjkmnp-z2-9]{10}$/);
  assert.notEqual(c, newInviteCode());
});
