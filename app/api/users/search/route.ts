/**
 * GET /api/users/search?q=<query>&limit=<n>   (signed-in members only)
 *
 * Finds members by username or display name only, never by email. Members
 * who blocked the searcher, or whom the searcher blocked, are left out. Each
 * result says where the two stand: connected, requested (by me), asked (by
 * them) or none, so the app can offer Message or Connect.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const me = auth.user.id;
  const raw = (req.nextUrl.searchParams.get('q') ?? '').trim().replace(/^@/, '');
  const limit = Math.min(20, Math.max(1, Number(req.nextUrl.searchParams.get('limit') ?? 10) || 10));
  // Letters, digits, spaces and a few name characters only: nothing that changes the query.
  const q = raw.replace(/[^\p{L}\p{N} ._'-]/gu, '').slice(0, 40);
  if (q.length < 2) return NextResponse.json({ users: [] });

  const db = getSupabaseAdmin();
  const { data: profiles, error } = await db.from('profiles').select('id, username, display_name, avatar_url')
    .or(`username.ilike.${q}%,display_name.ilike.${q}%,display_name.ilike.% ${q}%`).neq('id', me).limit(limit * 2);
  if (error) {
    console.error('[users search]', error.message);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
  const ids = (profiles ?? []).map(p => p.id);
  if (!ids.length) return NextResponse.json({ users: [] });

  const [{ data: blocks }, { data: links }] = await Promise.all([
    db.from('blocked_users').select('blocker_id,blocked_id').or(`and(blocker_id.eq.${me},blocked_id.in.(${ids.join(',')})),and(blocked_id.eq.${me},blocker_id.in.(${ids.join(',')}))`),
    db.from('chat_connections').select('id,requester_id,addressee_id,status').or(`and(requester_id.eq.${me},addressee_id.in.(${ids.join(',')})),and(addressee_id.eq.${me},requester_id.in.(${ids.join(',')}))`),
  ]);
  const blocked = new Set((blocks ?? []).map(b => (b.blocker_id === me ? b.blocked_id : b.blocker_id)));
  const link = new Map((links ?? []).map(l => [l.requester_id === me ? l.addressee_id : l.requester_id, l]));
  const users = (profiles ?? []).filter(p => p.username && !blocked.has(p.id)).slice(0, limit).map(p => {
    const l = link.get(p.id);
    // A declined request still looks "requested" to the person who sent it.
    const connection = !l ? 'none' : l.status === 'accepted' ? 'connected' : l.requester_id === me ? 'requested' : l.status === 'pending' ? 'asked' : 'none';
    return { ...p, connection, connection_id: l && connection !== 'none' ? l.id : null };
  });
  return NextResponse.json({ users });
}
