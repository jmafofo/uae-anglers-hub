/**
 * GET  /api/conversations/:id/messages[?before=<iso>]
 *   The newest 100 messages (or the 100 before a time), oldest first, each with
 *   reply, reactions, plan/poll answers and photo_url. → { messages, more }
 * POST /api/conversations/:id/messages  { body?, kind?, attachment?, reply_to? }
 *   kind: text | photo | spot | location | plan | poll (see lib/chat.ts).
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { prepareMessage } from '@/lib/chat';
import { enrichMessages, membership, MESSAGE_COLUMNS } from '@/lib/chat-load';

const PAGE = 100;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const db = getSupabaseAdmin();
  if (!(await membership(db, id, auth.user.id))) return NextResponse.json({ error: 'Not a member' }, { status: 403 });

  let q = db.from('messages').select(MESSAGE_COLUMNS).eq('conversation_id', id).order('created_at', { ascending: false }).limit(PAGE + 1);
  const before = req.nextUrl.searchParams.get('before');
  if (before && Number.isFinite(Date.parse(before))) q = q.lt('created_at', new Date(before).toISOString());
  const { data, error } = await q;
  if (error) {
    console.error('[conversations/messages] load', error);
    return NextResponse.json({ error: 'Failed to load messages' }, { status: 500 });
  }
  const rows = (data ?? []).slice(0, PAGE).reverse();
  return NextResponse.json({ messages: await enrichMessages(db, id, auth.user.id, rows), more: (data ?? []).length > PAGE });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const input = await req.json().catch(() => ({}));
  const prepared = prepareMessage(input, id);
  if (!prepared.ok) return NextResponse.json({ error: prepared.error }, { status: 400 });

  const db = getSupabaseAdmin();
  if (!(await membership(db, id, auth.user.id))) return NextResponse.json({ error: 'Not a member of this conversation' }, { status: 403 });

  let replyTo: string | null = null;
  if (typeof input.reply_to === 'string' && /^[0-9a-f-]{36}$/i.test(input.reply_to)) {
    const { data: r } = await db.from('messages').select('id').eq('id', input.reply_to).eq('conversation_id', id).maybeSingle();
    replyTo = r?.id ?? null;
  }
  if (prepared.kind === 'photo') {
    const path = (prepared.attachment as { path: string }).path;
    const { data: file } = await db.storage.from('chat-media').list(id, { search: path.slice(id.length + 1) });
    if (!file?.length) return NextResponse.json({ error: 'Upload the photo first' }, { status: 400 });
  }

  const { data, error } = await db.from('messages')
    .insert({ conversation_id: id, sender_id: auth.user.id, body: prepared.body, kind: prepared.kind, attachment: prepared.attachment, reply_to: replyTo })
    .select(MESSAGE_COLUMNS).single();
  if (error) {
    if (/can no longer message/.test(error.message)) return NextResponse.json({ error: error.message }, { status: 403 });
    if (/too many|slow down|throttle/i.test(error.message)) return NextResponse.json({ error: error.message }, { status: 429 });
    console.error('[conversations/messages] insert', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
  const [message] = await enrichMessages(db, id, auth.user.id, [data]);
  return NextResponse.json({ message });
}
