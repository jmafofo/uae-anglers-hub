/**
 * POST /api/conversations/:id/messages/:messageId/respond  { choice }
 * Plans: going | maybe | no. Polls: the option number as text ("0", "1"…).
 * choice null, or the same choice again, takes the answer back.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { tallyResponses, validChoice } from '@/lib/chat';
import { membership } from '@/lib/chat-load';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; messageId: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id, messageId } = await params;
  const me = auth.user.id, db = getSupabaseAdmin();
  const raw = (await req.json().catch(() => ({}))).choice;
  const choice = raw === null || raw === undefined ? null : String(raw);
  if (!(await membership(db, id, me))) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  const { data: msg } = await db.from('messages').select('id,kind,attachment,deleted_at,moderation_status').eq('id', messageId).eq('conversation_id', id).maybeSingle();
  if (!msg || msg.deleted_at || msg.moderation_status === 'removed' || (msg.kind !== 'plan' && msg.kind !== 'poll')) return NextResponse.json({ error: 'Not a plan or poll' }, { status: 404 });
  if (choice !== null && !validChoice(msg.kind, msg.attachment, choice)) return NextResponse.json({ error: 'Not an answer to this' }, { status: 400 });

  const { data: cur } = await db.from('message_responses').select('choice').eq('message_id', messageId).eq('user_id', me).maybeSingle();
  const res = choice === null || cur?.choice === choice
    ? await db.from('message_responses').delete().eq('message_id', messageId).eq('user_id', me)
    : await db.from('message_responses').upsert({ message_id: messageId, user_id: me, choice, created_at: new Date().toISOString() });
  if (res.error) return NextResponse.json({ error: 'Could not save your answer' }, { status: 500 });

  const { data: all } = await db.from('message_responses').select('user_id,choice').eq('message_id', messageId);
  const ids = [...new Set((all ?? []).map(r => r.user_id))];
  const { data: profs } = ids.length ? await db.from('profiles').select('id,display_name,username').in('id', ids) : { data: [] };
  const names = new Map((profs ?? []).map(p => [p.id, p.display_name || p.username || 'Angler']));
  return NextResponse.json({ responses: tallyResponses(all ?? [], me, names) });
}
