import test from 'node:test';
import assert from 'node:assert/strict';
import { groupMembers } from '../lib/online';
test('members are online for two and a half minutes, then recently active, and exact times stay private', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const row = (id: string, ago: number) => ({ id, username: id, display_name: id === 'a' ? null : 'Name', avatar_url: null, emirate: null, last_seen_at: new Date(now - ago).toISOString(), can_message: id !== 'b' });
  const d = groupMembers([row('a', 0), row('b', 149_000), row('c', 151_000), row('d', 2 * 86_400_000)], now);
  assert.deepEqual(d.online.map(m => [m.id, m.name, m.canMessage]), [['a', 'a', true], ['b', 'Name', false]]);
  assert.deepEqual(d.recent.map(m => [m.id, m.when]), [['c', 'today'], ['d', 'week']]);
  assert.ok(!JSON.stringify(d).includes('2026-'));
});
