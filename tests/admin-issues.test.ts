import test from 'node:test';
import assert from 'node:assert/strict';
import { actionsFor, applyFilters, DEFAULTS, isHandled, ISSUE_TYPES, readFilters, writeFilters, type Issue, type IssueType } from '../lib/admin-issues';
const now = Date.parse('2026-12-01T12:00Z');
const make = (type: IssueType, at: string, x: Partial<Issue> = {}): Issue => ({ key: `${type}:1`, type, id: '1', title: 't', detail: '', who: '', email: null, at, href: null, handled: false, log: [], ...x });
const list = [make('ideas', '2026-11-30T00:00:00Z', { title: 'Night spots' }), make('reports', '2026-12-01T00:00:00Z'), make('refunds', '2026-11-01T00:00:00Z', { who: 'Sara' }), make('unconfirmed', '2026-05-01T00:00:00Z', { handled: true, email: 'x@y.com' })];
const types = (f: Partial<typeof DEFAULTS>) => applyFilters(list, { ...DEFAULTS, ...f }, now).map(i => i.type);
test('issues sort and filter', () => {
  assert.deepEqual(types({}), ['refunds', 'reports', 'ideas']);
  assert.deepEqual(types({ sort: 'newest' }), ['reports', 'ideas', 'refunds']); assert.deepEqual(types({ sort: 'oldest', state: 'all' })[0], 'unconfirmed');
  assert.deepEqual(types({ state: 'handled' }), ['unconfirmed']); assert.deepEqual(types({ urgency: 'high' }), ['refunds', 'reports']);
  assert.deepEqual(types({ age: 'day' }), ['reports']); assert.deepEqual(types({ age: 'older' }), ['refunds']); assert.deepEqual(types({ q: 'sara' }), ['refunds']); assert.deepEqual(types({ q: 'spots night' }), ['ideas']); assert.deepEqual(types({ type: 'ideas', urgency: 'high' }), []);
});
test('the newest handled or reopened entry decides', () => {
  assert.equal(isHandled([]), false); const h = { action: 'handled' as const, note: '', at: '2026-12-01T01:00Z' };
  assert.equal(isHandled([h, { action: 'note', note: 'x', at: '2026-12-01T09:00Z' }]), true); assert.equal(isHandled([{ action: 'reopened', note: '', at: '2026-12-01T02:00Z' }, h]), false);
});
test('filters survive the address bar, and nonsense is ignored', () => {
  const f = { ...DEFAULTS, type: 'overdue' as const, age: 'week' as const, q: 'a b' };
  assert.deepEqual(readFilters(new URLSearchParams(writeFilters(f))), f); assert.equal(writeFilters(DEFAULTS), '');
  assert.deepEqual(readFilters(new URLSearchParams('type=__proto__&sort=x&state=1')), DEFAULTS);
});
test('every type has a label, and final decisions ask first', () => {
  for (const t of Object.keys(ISSUE_TYPES) as IssueType[]) for (const a of actionsFor({ type: t, id: '1', key: `${t}:1` })) assert.ok(a.label && a.url.startsWith('/api/'));
  for (const a of actionsFor({ type: 'charterReports', id: '1', key: 'k' })) assert.ok(a.confirm);
  assert.ok(actionsFor({ type: 'reports', id: '1', key: 'k' }).find(a => a.label === 'Remove the post')!.confirm);
});
