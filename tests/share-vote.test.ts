import test from 'node:test';
import assert from 'node:assert/strict';
import { shareMessage } from '../lib/share-vote';
test('share links open on the item, and say "my" only for the owner', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const mine = shareMessage('video', id, 'A & B? #1', 'Me', true), other = shareMessage('catch', id, 'Hammour, 7.8 kg', 'Ali', false);
  assert.equal(mine.url, `https://uaeangler.com/videos/${id}`); assert.equal(other.url, `https://uaeangler.com/catch-of-the-month/${id}`);
  assert.match(mine.text, /^Vote for my video/); assert.doesNotMatch(other.text, /\bmy\b/);
  assert.equal(new URL(mine.whatsapp).searchParams.get('text'), `${mine.text} ${mine.url}`);
});
