/**
 * Connect before you chat.
 *
 * GET  /api/connections
 *   → { incoming: [request], outgoing: [request], connections: [{ id, user, since }] }
 *     request = { id, user: { id, username, display_name, avatar_url }, note, created_at }
 * POST /api/connections  { user_id | username, note? }
 *   Asks another member to connect. If they already asked you, you are
 *   connected at once. A declined request is not revealed to the sender: the
 *   answer stays "pending" and no new request goes out for 30 days.
 *   → { status: 'pending' | 'accepted', id }
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const PER_DAY = 20;
const RETRY_DAYS = 30;
const PROFILE = 'id,username,display_name,avatar_url';

type Row = { id: string; requester_id: string; addressee_id: string; status: string; note: string | null; created_at: string; responded_at: string | null };

export async function GET(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const me = auth.user.id, db = getSupabaseAdmin();
  const { data, error } = await db.from('chat_connections').select('id,requester_id,addressee_id,status,note,created_at,responded_at')
    .or(`requester_id.eq.${me},addressee_id.eq.${me}`).in('status', ['pending', 'accepted']).order('created_at', { ascending: false }).limit(1000);
  if (error) return NextResponse.json({ error: 'Could not load connections' }, { status: 500 });
  const rows = (data ?? []) as Row[];
  const other = (r: Row) => (r.requester_id === me ? r.addressee_id : r.requester_id);
  const ids = [...new Set(rows.map(other))];
  const { data: profs } = ids.length ? await db.from('profiles').select(PROFILE).in('id', ids) : { data: [] };
  const byId = new Map((profs ?? []).map(p => [p.id, p]));
  const view = (r: Row) => ({ id: r.id, user: byId.get(other(r)) ?? { id: other(r), username: null, display_name: null, avatar_url: null }, note: r.note, created_at: r.created_at });
  return NextResponse.json({
    incoming: rows.filter(r => r.status === 'pending' && r.addressee_id === me).map(view),
    outgoing: rows.filter(r => r.status === 'pending' && r.requester_id === me).map(r => ({ ...view(r), note: undefined })),
    connections: rows.filter(r => r.status === 'accepted').map(r => ({ id: r.id, user: view(r).user, since: r.responded_at ?? r.created_at })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const me = auth.user.id, db = getSupabaseAdmin();
  const body = await req.json().catch(() => ({})) as { user_id?: unknown; username?: unknown; note?: unknown };
  let to = typeof body.user_id === 'string' && /^[0-9a-f-]{36}$/i.test(body.user_id) ? body.user_id : null;
  if (!to && typeof body.username === 'string' && body.username.trim()) {
    const { data } = await db.from('profiles').select('id').eq('username', body.username.trim().replace(/^@/, '').toLowerCase()).maybeSingle();
    to = data?.id ?? null;
  }
  if (!to) return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  if (to === me) return NextResponse.json({ error: 'That is you' }, { status: 400 });
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 200) || null : null;

  const { data: existing } = await db.from('chat_connections').select('id,requester_id,addressee_id,status,responded_at')
    .or(`and(requester_id.eq.${me},addressee_id.eq.${to}),and(requester_id.eq.${to},addressee_id.eq.${me})`).maybeSingle();
  if (existing?.status === 'accepted') return NextResponse.json({ status: 'accepted', id: existing.id });
  // They already asked you: answering in kind connects you both.
  if (existing?.status === 'pending' && existing.requester_id === to) {
    await db.from('chat_connections').update({ status: 'accepted', responded_at: new Date().toISOString() }).eq('id', existing.id);
    return NextResponse.json({ status: 'accepted', id: existing.id });
  }
  if (existing?.status === 'pending') return NextResponse.json({ status: 'pending', id: existing.id });

  const { data: allowed } = await db.rpc('can_request_connection', { p_from: me, p_to: to });
  if (!allowed) return NextResponse.json({ error: 'This angler is not accepting connection requests' }, { status: 403 });

  if (existing?.status === 'declined') {
    // Not revealed: looks pending to the sender. A fresh request only after 30 days.
    const since = Date.parse(existing.responded_at ?? '') || 0;
    if (existing.requester_id === me && Date.now() - since < RETRY_DAYS * 86400000) return NextResponse.json({ status: 'pending', id: existing.id });
    await db.from('chat_connections').delete().eq('id', existing.id);
  }

  const dayAgo = new Date(Date.now() - 86400000).toISOString();
  const { count } = await db.from('chat_connections').select('id', { count: 'exact', head: true }).eq('requester_id', me).gte('created_at', dayAgo);
  if ((count ?? 0) >= PER_DAY) return NextResponse.json({ error: `You can send up to ${PER_DAY} requests a day. Try again tomorrow.` }, { status: 429 });

  const { data, error } = await db.from('chat_connections').insert({ requester_id: me, addressee_id: to, note }).select('id').single();
  if (error) return NextResponse.json({ error: 'Could not send the request' }, { status: 500 });
  return NextResponse.json({ status: 'pending', id: data.id }, { status: 201 });
}
