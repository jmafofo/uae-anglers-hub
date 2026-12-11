/**
 * GET /api/conversations/public[?emirate=dubai]   (signed in)
 * Public fishing groups anyone can join, most active first.
 * → { groups: [{ id, name, description, emirate, member_count, last_message_at, joined }] }
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const db = getSupabaseAdmin();
  let q = db.from('conversations').select('id, name, description, emirate, last_message_at').eq('type', 'group').eq('is_public', true)
    .order('last_message_at', { ascending: false }).limit(100);
  const emirate = req.nextUrl.searchParams.get('emirate');
  if (emirate && /^[a-z-]{3,20}$/.test(emirate)) q = q.eq('emirate', emirate);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: 'Could not load groups' }, { status: 500 });
  const ids = (data ?? []).map(g => g.id);
  const { data: members } = ids.length ? await db.from('conversation_members').select('conversation_id, user_id').in('conversation_id', ids) : { data: [] };
  const count = new Map<string, number>(), mine = new Set<string>();
  for (const m of members ?? []) {
    count.set(m.conversation_id, (count.get(m.conversation_id) ?? 0) + 1);
    if (m.user_id === auth.user.id) mine.add(m.conversation_id);
  }
  return NextResponse.json({ groups: (data ?? []).map(g => ({ ...g, member_count: count.get(g.id) ?? 0, joined: mine.has(g.id) })) });
}
