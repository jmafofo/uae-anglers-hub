/** POST /api/conversations/:id/messages/:messageId/react  { emoji } — emoji null or the same one removes it. */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { REACTIONS, tallyReactions } from '@/lib/chat';
import { membership } from '@/lib/chat-load';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; messageId: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id, messageId } = await params;
  const me = auth.user.id, db = getSupabaseAdmin();
  const emoji = (await req.json().catch(() => ({}))).emoji ?? null;
  if (emoji !== null && !(REACTIONS as readonly string[]).includes(emoji)) return NextResponse.json({ error: 'Unknown reaction' }, { status: 400 });
  if (!(await membership(db, id, me))) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  const { data: msg } = await db.from('messages').select('id,deleted_at').eq('id', messageId).eq('conversation_id', id).maybeSingle();
  if (!msg || msg.deleted_at) return NextResponse.json({ error: 'Message not found' }, { status: 404 });

  const { data: cur } = await db.from('message_reactions').select('emoji').eq('message_id', messageId).eq('user_id', me).maybeSingle();
  const res = emoji === null || cur?.emoji === emoji
    ? await db.from('message_reactions').delete().eq('message_id', messageId).eq('user_id', me)
    : await db.from('message_reactions').upsert({ message_id: messageId, user_id: me, emoji, created_at: new Date().toISOString() });
  if (res.error) return NextResponse.json({ error: 'Could not react' }, { status: 500 });
  const { data: all } = await db.from('message_reactions').select('user_id,emoji').eq('message_id', messageId);
  return NextResponse.json({ reactions: tallyReactions(all ?? [], me) });
}
