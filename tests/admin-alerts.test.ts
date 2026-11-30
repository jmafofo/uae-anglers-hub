import test from 'node:test';
import assert from 'node:assert/strict';
(globalThis as Record<string, unknown>).WebSocket ??= class {};
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'http://db.test', SUPABASE_SERVICE_ROLE_KEY: 'service', RESEND_API_KEY: 're_test' });
test('support hears once about each item, and again if the email failed', async () => {
  const items = [{ kind: 'report', ref_id: '1', title: 'thread reported as spam: <b>x</b>' }, { kind: 'video', ref_id: '2', title: 'Kingfish' }, { kind: 'video', ref_id: '3', title: 'GT' }];
  const mails: Array<{ key: string | null; body: Record<string, string> }> = []; let saved = 0, fail = true;
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('resend')) { mails.push({ key: new Headers(init!.headers).get('Idempotency-Key'), body: JSON.parse(String(init!.body)) }); return fail ? json({ name: 'application_error', message: 'down', statusCode: 500 }, 500) : json({ id: 'm' }); }
    if (url.includes('/rpc/pending_admin_alerts')) return json(saved ? [] : items);
    saved = JSON.parse(String(init!.body)).length; return new Response(null, { status: 201 });
  }) as typeof fetch;
  const { sendAdminAlerts } = await import('../lib/admin-alerts');
  await assert.rejects(sendAdminAlerts()); assert.equal(saved, 0);
  fail = false;
  assert.equal(await sendAdminAlerts(), 3); assert.equal(saved, 3);
  assert.equal(await sendAdminAlerts(), 0); assert.equal(mails.length, 2);
  assert.equal(mails[0].key, mails[1].key);
  assert.equal(mails[1].body.to, 'support@uaeangler.com');
  assert.equal(mails[1].body.subject, 'Needs review: 1 reported post, 2 videos to approve');
  assert.ok(!mails[1].body.html.includes('<b>x'));
});
