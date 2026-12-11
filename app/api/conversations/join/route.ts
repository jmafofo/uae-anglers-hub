/**
 * POST /api/conversations/join  { code } (invite link) or { id } (a public group)
 * Adds the signed-in angler to the group. → { id, name }
 * People who blocked, or were blocked by, the group's creator cannot join.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const MAX_MEMBERS = 50;

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const me = auth.user.id, db = getSupabaseAdmin();
  const b = await req.json().catch(() => ({})) as { code?: unknown; id?: unknown };
  // Accept a whole pasted link as well as the bare code.
  const code = typeof b.code === 'string' ? (b.code.match(/(?:join=)?([a-z2-9]{10})\s*$/i)?.[1] ?? '').toLowerCase() : '';
  let q = db.from('conversations').select('id, name, type, created_by, is_public, invite_code');
  if (code) q = q.eq('invite_code', code);
  else if (typeof b.id === 'string' && /^[0-9a-f-]{36}$/i.test(b.id)) q = q.eq('id', b.id).eq('is_public', true);
  else return NextResponse.json({ error: 'Invite link not valid' }, { status: 400 });
  const { data: conv } = await q.maybeSingle();
  if (!conv || conv.type !== 'group') return NextResponse.json({ error: code ? 'This invite link has expired or is not valid' : 'Group not found' }, { status: 404 });

  const { data: already } = await db.from('conversation_members').select('user_id').eq('conversation_id', conv.id).eq('user_id', me).maybeSingle();
  if (already) return NextResponse.json({ id: conv.id, name: conv.name });
  if (conv.created_by) {
    const { data: blocked } = await db.from('blocked_users').select('blocker_id')
      .or(`and(blocker_id.eq.${conv.created_by},blocked_id.eq.${me}),and(blocker_id.eq.${me},blocked_id.eq.${conv.created_by})`).limit(1);
    if (blocked?.length) return NextResponse.json({ error: 'You cannot join this group' }, { status: 403 });
  }
  const { count } = await db.from('conversation_members').select('user_id', { count: 'exact', head: true }).eq('conversation_id', conv.id);
  if ((count ?? 0) >= MAX_MEMBERS) return NextResponse.json({ error: `This group is full (${MAX_MEMBERS} members)` }, { status: 409 });
  const { error } = await db.from('conversation_members').insert({ conversation_id: conv.id, user_id: me, role: 'member' });
  if (error) return NextResponse.json({ error: 'Could not join' }, { status: 500 });
  return NextResponse.json({ id: conv.id, name: conv.name });
}
