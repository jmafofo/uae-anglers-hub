/**
 * Loads chat messages with what the app shows around them: the message being
 * replied to, reactions, plan and poll answers, and short-lived photo links.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { redactMessage } from '@/lib/message-privacy';
import { tallyReactions, tallyResponses } from '@/lib/chat';

export const MESSAGE_COLUMNS = 'id, conversation_id, sender_id, body, created_at, edited_at, deleted_at, moderation_status, kind, reply_to, attachment';
const PHOTO_LINK_SECONDS = 6 * 3600;

type Row = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string; edited_at: string | null; deleted_at: string | null; moderation_status: string | null; kind: string | null; reply_to: string | null; attachment: Record<string, unknown> | null };

const hidden = (m: Row) => Boolean(m.deleted_at || m.moderation_status === 'flagged' || m.moderation_status === 'removed');

/** Strips a deleted or removed message to a tombstone, cards included. */
function clean(m: Row): Row {
  const r = redactMessage(m);
  return hidden(m) ? { ...r, kind: 'text', attachment: null } : { ...r, kind: m.kind ?? 'text' };
}

export async function enrichMessages(db: SupabaseClient, conversationId: string, me: string, rows: Row[]) {
  const ids = rows.map(m => m.id);
  if (!ids.length) return [];
  const replyIds = [...new Set(rows.map(m => m.reply_to).filter((x): x is string => Boolean(x)))];
  const known = new Map(rows.map(m => [m.id, m]));
  const missing = replyIds.filter(id => !known.has(id));
  const cardIds = rows.filter(m => (m.kind === 'plan' || m.kind === 'poll') && !hidden(m)).map(m => m.id);

  const [reactRes, respRes, replyRes] = await Promise.all([
    db.from('message_reactions').select('message_id,user_id,emoji').in('message_id', ids),
    cardIds.length ? db.from('message_responses').select('message_id,user_id,choice').in('message_id', cardIds) : Promise.resolve({ data: [] }),
    missing.length ? db.from('messages').select(MESSAGE_COLUMNS).in('id', missing).eq('conversation_id', conversationId) : Promise.resolve({ data: [] }),
  ]);
  for (const r of (replyRes.data ?? []) as Row[]) known.set(r.id, r);

  const responders = [...new Set(((respRes.data ?? []) as { user_id: string }[]).map(r => r.user_id))];
  const { data: profs } = responders.length ? await db.from('profiles').select('id,display_name,username').in('id', responders) : { data: [] };
  const names = new Map((profs ?? []).map(p => [p.id, p.display_name || p.username || 'Angler']));

  // Photos: only files stored under this conversation get a link.
  const photoPaths = [...rows, ...known.values()]
    .filter(m => m.kind === 'photo' && !hidden(m) && typeof m.attachment?.path === 'string' && (m.attachment.path as string).startsWith(`${conversationId}/`))
    .map(m => m.attachment!.path as string);
  const links = new Map<string, string>();
  if (photoPaths.length) {
    const { data } = await db.storage.from('chat-media').createSignedUrls([...new Set(photoPaths)], PHOTO_LINK_SECONDS);
    for (const d of data ?? []) if (d.signedUrl && d.path) links.set(d.path, d.signedUrl);
  }
  const photoUrl = (m: Row) => (m.kind === 'photo' && typeof m.attachment?.path === 'string' ? links.get(m.attachment.path as string) ?? null : null);

  const reactBy = new Map<string, { user_id: string; emoji: string }[]>();
  for (const r of (reactRes.data ?? []) as { message_id: string; user_id: string; emoji: string }[]) (reactBy.get(r.message_id) ?? reactBy.set(r.message_id, []).get(r.message_id)!).push(r);
  const respBy = new Map<string, { user_id: string; choice: string }[]>();
  for (const r of (respRes.data ?? []) as { message_id: string; user_id: string; choice: string }[]) (respBy.get(r.message_id) ?? respBy.set(r.message_id, []).get(r.message_id)!).push(r);

  return rows.map(raw => {
    const m = clean(raw);
    const rep = raw.reply_to ? known.get(raw.reply_to) : null;
    const reply = rep ? (() => { const c = clean(rep); return { id: c.id, sender_id: c.sender_id, body: c.body, kind: c.kind, deleted: hidden(rep), photo_url: photoUrl(rep) }; })() : null;
    return {
      ...m,
      photo_url: photoUrl(raw),
      reply,
      reactions: tallyReactions(reactBy.get(raw.id) ?? [], me),
      responses: (m.kind === 'plan' || m.kind === 'poll') ? tallyResponses(respBy.get(raw.id) ?? [], me, names) : null,
    };
  });
}

/** Membership row for the caller, or null. */
export async function membership(db: SupabaseClient, conversationId: string, me: string) {
  const { data } = await db.from('conversation_members').select('role, muted_until').eq('conversation_id', conversationId).eq('user_id', me).maybeSingle();
  return data as { role: string; muted_until: string | null } | null;
}
