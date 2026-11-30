import test from 'node:test';
import assert from 'node:assert/strict';
(globalThis as Record<string, unknown>).WebSocket ??= class {};
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'http://db.test', SUPABASE_SERVICE_ROLE_KEY: 'service', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', RESEND_API_KEY: 're_test' });
const U1 = '00000000-0000-4000-8000-000000000001', U2 = '00000000-0000-4000-8000-000000000002';
const row = (id: string, user: string) => ({ id, user_id: user, title: `Idea\r\nBcc: ${id}`, body: '<script>x</script>', category: 'feature', created_at: '2026-11-30T16:00:00Z', suggestion_deliveries: null });

test('suggestions reach support, and one that fails is kept for the next try', async () => {
  const mails: Array<{ key: string | null; body: Record<string, string> }> = [], saved: string[] = [];
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('resend')) {
      const body = JSON.parse(String(init!.body)); mails.push({ key: new Headers(init!.headers).get('Idempotency-Key'), body });
      return mails.length === 2 ? json({ name: 'rate_limit_exceeded', message: 'slow down', statusCode: 429 }, 429) : json({ id: 'mail' });
    }
    if (url.includes('/suggestion_deliveries')) { saved.push(JSON.parse(String(init!.body)).suggestion_id); return new Response(null, { status: 201 }); }
    if (url.includes('/suggestions')) { assert.match(url, /suggestion_deliveries=is\.null/); return json([row('a', U1), row('b', U1), row('c', U2)]); }
    if (url.includes('/auth/')) return json({ id: 'u', email: 'member@example.com', email_confirmed_at: url.includes(U1) ? '2026-01-01' : null });
    return json([{ username: 'angler', display_name: null }]);
  }) as typeof fetch;
  const { deliverSuggestions } = await import('../lib/suggestion-delivery');
  const result = await deliverSuggestions();
  assert.equal(result.sent, 2, result.errors.join("; "));
  assert.equal(result.errors.length, 1);
  assert.deepEqual(saved, ['a', 'c']); // b stays undelivered
  assert.deepEqual(mails.map(m => m.key), ['suggestion-a', 'suggestion-b', 'suggestion-c']);
  assert.equal(mails[0].body.to, 'support@uaeangler.com');
  assert.equal(mails[0].body.subject, 'Member suggestion: Idea Bcc: a');
  assert.equal(mails[0].body.reply_to, 'member@example.com');
  assert.equal(mails[2].body.reply_to, undefined); // unconfirmed address
  assert.ok(!mails[0].body.html.includes('<script>'));
});
