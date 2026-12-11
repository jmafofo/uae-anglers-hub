/**
 * POST /api/conversations/dm  { username } or { user_id }
 *   403 { code: 'not_connected', connection: none|requested|asked, connection_id, user_id } until the two are connected
 * Opens (or creates) the direct chat with another member, for Ocean Sentinel.
 * The database decides who may be messaged (blocks and message settings).
 * → { id }
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal, getUserSupabase } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => ({})) as { username?: unknown; user_id?: unknown };
  let otherId = typeof body.user_id === 'string' && /^[0-9a-f-]{36}$/i.test(body.user_id) ? body.user_id : null;
  if (!otherId && typeof body.username === 'string' && body.username.trim()) {
    const { data } = await getSupabaseAdmin().from('profiles').select('id').eq('username', body.username.trim().toLowerCase()).maybeSingle();
    otherId = data?.id ?? null;
  }
  if (!otherId) return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  if (otherId === auth.user.id) return NextResponse.json({ error: 'You cannot message yourself' }, { status: 400 });
  const { data: id, error } = await getUserSupabase(auth.token).rpc('get_or_create_dm', { p_other_user_id: otherId });
  if (error || !id) {
    // Not connected yet: say where the two stand so the app can offer Connect.
    const me = auth.user.id;
    const { data: link } = await getSupabaseAdmin().from('chat_connections').select('id,requester_id,status')
      .or(`and(requester_id.eq.${me},addressee_id.eq.${otherId}),and(requester_id.eq.${otherId},addressee_id.eq.${me})`).maybeSingle();
    const connection = !link || link.status === 'accepted' ? (link ? 'connected' : 'none')
      : link.requester_id === me ? 'requested' : link.status === 'pending' ? 'asked' : 'none';
    if (connection !== 'connected') {
      return NextResponse.json({ error: 'Connect first', code: 'not_connected', connection, connection_id: link?.id ?? null, user_id: otherId }, { status: 403 });
    }
    return NextResponse.json({ error: 'This member cannot be messaged', code: 'refused' }, { status: 403 });
  }
  return NextResponse.json({ id });
}
