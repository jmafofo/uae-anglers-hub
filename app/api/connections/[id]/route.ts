/**
 * POST /api/connections/:id  { action }
 *   accept | decline  — the member who was asked
 *   cancel            — the member who asked, while it is pending
 *   remove            — either member, once connected: one-to-one chat stops
 * Declining is silent: the sender is not told.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const action = String((await req.json().catch(() => ({})) as { action?: unknown }).action ?? '');
  const me = auth.user.id, db = getSupabaseAdmin();
  const { data: c } = await db.from('chat_connections').select('id,requester_id,addressee_id,status').eq('id', id).maybeSingle();
  if (!c || (c.requester_id !== me && c.addressee_id !== me)) return NextResponse.json({ error: 'Request not found' }, { status: 404 });
  const now = new Date().toISOString();
  let res;
  if ((action === 'accept' || action === 'decline') && c.status === 'pending' && c.addressee_id === me) {
    res = await db.from('chat_connections').update({ status: action === 'accept' ? 'accepted' : 'declined', responded_at: now }).eq('id', id);
  } else if (action === 'cancel' && c.status === 'pending' && c.requester_id === me) {
    res = await db.from('chat_connections').delete().eq('id', id);
  } else if (action === 'remove' && c.status === 'accepted') {
    res = await db.from('chat_connections').delete().eq('id', id);
  } else {
    return NextResponse.json({ error: 'That cannot be done with this request' }, { status: 400 });
  }
  if (res.error) return NextResponse.json({ error: 'Could not update' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
