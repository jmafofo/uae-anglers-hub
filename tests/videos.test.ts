import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYouTube } from '../lib/youtube';
import { monthKey, monthName, winner } from '../lib/video-month';
test('YouTube links are recognised and rebuilt, everything else refused', () => {
  const v = 'https://www.youtube.com/watch?v=W4-Vie4zJ9g';
  for (const u of [v, 'youtu.be/W4-Vie4zJ9g?t=3', 'https://m.youtube.com/watch?v=W4-Vie4zJ9g&list=x', 'https://youtube.com/shorts/W4-Vie4zJ9g', 'https://www.youtube.com/live/W4-Vie4zJ9g?x=1', 'http://www.youtube.com/embed/W4-Vie4zJ9g', '  ' + v + ' ']) assert.deepEqual(parseYouTube(u), { kind: 'video', id: 'W4-Vie4zJ9g', url: v }, u);
  assert.deepEqual(parseYouTube('https://www.youtube.com/@MalluAnglers/videos'), { kind: 'channel', url: 'https://www.youtube.com/@malluanglers' });
  assert.equal(parseYouTube('https://www.youtube.com/channel/UC' + 'a'.repeat(22))?.kind, 'channel');
  assert.equal(parseYouTube('youtube.com/c/Some.Name')?.kind, 'channel');
  for (const u of ['', 'hello', 'https://evil.com/watch?v=W4-Vie4zJ9g', 'https://youtube.com.evil.com/watch?v=W4-Vie4zJ9g', 'https://evil.com/youtube.com', 'javascript:alert(1)', 'https://youtube.com@evil.com/watch?v=W4-Vie4zJ9g', 'https://www.youtube.com:8080/watch?v=W4-Vie4zJ9g', 'https://www.youtube.com/watch?v=short', 'https://www.youtube.com/watch?v=W4-Vie4zJ9g%22onload', 'https://www.youtube.com/', 'https://www.youtube.com/playlist?list=x', 'https://vimeo.com/1', 'http://169.254.169.254/watch?v=W4-Vie4zJ9g']) assert.equal(parseYouTube(u), null, u);
});
test('months follow UAE time and a month with no votes has no winner', () => {
  assert.equal(monthKey(new Date('2026-11-30T19:59:59Z')), '2026-11-01'); assert.equal(monthKey(new Date('2026-11-30T20:00:00Z')), '2026-12-01');
  assert.equal(monthKey(new Date('2027-01-10T00:00:00Z'), -1), '2026-12-01'); assert.equal(monthName('2026-12-01'), 'December 2026');
  const r = { id: 'a', videoId: 'x', title: 't', creator: 'c' };
  assert.equal(winner([]), null); assert.equal(winner([{ ...r, likes: 0 }]), null); assert.equal(winner([{ ...r, likes: 2 }])?.id, 'a');
});
