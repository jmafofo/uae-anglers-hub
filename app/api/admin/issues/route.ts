import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { deliverSuggestions } from '@/lib/suggestion-delivery';
import { sendAdminAlerts } from '@/lib/admin-alerts';
import { ISSUE_TYPES, type LogEntry } from '@/lib/admin-issues';
import { loadIssues } from '@/lib/admin-issues-load';

export const dynamic = 'force-dynamic';
async function requireAdmin(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth;
  const { data } = await getSupabaseAdmin().from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  return data?.is_admin ? auth : { ok: false as const, response: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
}
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  try {
    const { issues, failed, historyFailed } = await loadIssues();
    return NextResponse.json({ issues, failed: [...failed.map(t => ISSUE_TYPES[t]), ...(historyFailed ? ['What has been handled'] : [])] }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('[admin issues]', e instanceof Error ? e.message : 'failed');
    return NextResponse.json({ error: 'Issues could not be loaded.' }, { status: 503 });
  }
}

const key = z.string().regex(/^[a-zA-Z]{3,30}:[\w-]{1,80}$/).refine(k => Object.hasOwn(ISSUE_TYPES, k.split(':')[0]));
const keys = z.array(key).min(1).max(200);
const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('handled'), keys }), z.object({ action: z.literal('reopened'), keys }),
  z.object({ action: z.literal('note'), key, note: z.string().trim().min(1).max(1000) }),
  z.object({ action: z.literal('acted'), key, note: z.string().trim().max(1000) }),
  z.object({ action: z.literal('sendSuggestions'), key }), z.object({ action: z.literal('sendAlerts'), key }), z.object({ action: z.literal('resendConfirmation'), key }),
]);
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const p = input.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
  const b = p.data, db = getSupabaseAdmin();
  const record = async (rows: { issue_key: string; action: LogEntry['action']; note: string }[]) => { const { error } = await db.from('admin_issue_log').insert(rows.map(r => ({ ...r, admin_id: auth.user.id }))); return !error; };
  const saved = (ok: boolean) => ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Could not save.' }, { status: 503 });
  if (b.action === 'handled' || b.action === 'reopened') return saved(await record(b.keys.map(k => ({ issue_key: k, action: b.action, note: '' }))));
  if (b.action === 'note' || b.action === 'acted') return saved(await record([{ issue_key: b.key, action: b.action, note: b.note }]));
  try {
    if (b.action === 'sendSuggestions') { const r = await deliverSuggestions(50); if (r.errors.length) throw new Error('Some could not be sent.'); await record([{ issue_key: b.key, action: 'acted', note: 'Sent again' }]); }
    else if (b.action === 'sendAlerts') { await sendAdminAlerts(); await record([{ issue_key: b.key, action: 'acted', note: 'Sent' }]); }
    else {
      const id = b.key.split(':')[1], { data, error } = await db.auth.admin.getUserById(id);
      if (error || !data.user?.email) return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
      if (data.user.email_confirmed_at) return NextResponse.json({ error: 'This address is already confirmed. Refresh the page.' }, { status: 409 });
      const { data: recent } = await db.from('admin_issue_log').select('id').eq('issue_key', b.key).eq('action', 'acted').gt('created_at', new Date(Date.now() - 86400000).toISOString()).limit(1);
      if (recent?.length) return NextResponse.json({ error: 'Already resent in the last day.' }, { status: 429 });
      const pub = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
      const sent = await pub.auth.resend({ type: 'signup', email: data.user.email });
      if (sent.error) return NextResponse.json({ error: 'The email could not be sent. Try later.' }, { status: 502 });
      await record([{ issue_key: b.key, action: 'acted', note: 'Confirmation email resent' }]);
    }
    return NextResponse.json({ ok: true });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : 'That did not work.' }, { status: 502 }); }
}
