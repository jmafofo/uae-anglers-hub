import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from '../lib/safe-next';
test('sign-in returns only to pages on this site', () => {
  for (const ok of ['/dealers/join', '/shop?market=dealers&q=a%20b', '/orders/1#x', '/ocean-sentinel#pricing', '/', '/auth/reset-password', '/profile/login-fan']) assert.equal(safeNext(ok), ok);
  for (const bad of [null, undefined, '', 'dealers/join', 'https://evil.com', '//evil.com', '///evil.com', '/\\evil.com', '/\\/evil.com', '\\\\evil.com', '/\t/evil.com', '/\n/evil.com', ' //evil.com', 'javascript:alert(1)', 'data:text/html,x', '/x/..//evil.com', '/.//evil.com', '/login', '/login?next=/login', '/signup', '/auth/confirm?code=1', '/api/x', '/' + 'a'.repeat(600)]) assert.equal(safeNext(bad), '/', String(bad));
});
