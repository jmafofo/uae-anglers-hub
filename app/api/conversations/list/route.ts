/**
 * GET /api/conversations/list
 *
 * Returns all conversations the authenticated user is a member of,
 * plus member profiles for display-name rendering.
 *
 * Uses the admin client to bypass the recursive RLS policy on
 * conversation_members.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;

  const admin = getSupabaseAdmin();

  // 1. Get the user's memberships + conversation data
  const { data: memberships, error: mErr } = await admin
    .from('conversation_members')
    .select('conversation_id, last_read_at, role, muted_until, conversations(id, type, name, last_message_at, created_by)')
    .eq('user_id', auth.user.id);

  if (mErr) {
    console.error('[conversations/list] memberships', mErr);
    return NextResponse.json({ error: 'Failed to load conversations' }, { status: 500 });
  }

  const rows = memberships ?? [];
  const convs = rows
    .map((r: unknown) => {
      const row = r as { conversation_id: string; last_read_at: string; conversations: Array<{ id: string; type: 'dm' | 'group'; name: string | null; last_message_at: string }> | null };
      const conv = Array.isArray(row.conversations) ? row.conversations[0] : row.conversations;
      return conv ? { ...conv, last_read_at: row.last_read_at, my_role: (row as { role?: string }).role ?? 'member', muted_until: (row as { muted_until?: string | null }).muted_until ?? null } : null;
    })
    .filter((c): c is { id: string; type: 'dm' | 'group'; name: string | null; last_message_at: string; last_read_at: string; created_by: string | null; my_role: string; muted_until: string | null } => Boolean(c));

  if (convs.length === 0) {
    return NextResponse.json({ conversations: [] });
  }

  const convIds = convs.map((c) => c.id);

  // 2. Get all members for these conversations (with profile info)
  const { data: members, error: membersErr } = await admin
    .from('conversation_members')
    .select('conversation_id, user_id, profiles(id, username, display_name)')
    .in('conversation_id', convIds);

  if (membersErr) {
    console.error('[conversations/list] members', membersErr);
    return NextResponse.json({ error: 'Failed to load members' }, { status: 500 });
  }

  // Build profile map keyed by user_id
  const profMap = new Map<string, { username: string; display_name: string | null }>();
  for (const m of members ?? []) {
    const p = (m as unknown as { profiles?: { id: string; username: string; display_name: string | null } }).profiles;
    if (p && !profMap.has(p.id)) {
      profMap.set(p.id, { username: p.username, display_name: p.display_name });
    }
  }

  // Last message of each chat, for the preview line.
  const { data: recent } = await admin.from('messages').select('conversation_id, sender_id, body, kind, deleted_at, moderation_status, created_at')
    .in('conversation_id', convIds).order('created_at', { ascending: false }).limit(Math.min(1000, convIds.length * 20));
  const lastBy = new Map<string, { sender_id: string; body: string; kind: string; hidden: boolean }>();
  for (const m of recent ?? []) if (!lastBy.has(m.conversation_id)) lastBy.set(m.conversation_id, { sender_id: m.sender_id, body: m.body, kind: m.kind ?? 'text', hidden: Boolean(m.deleted_at || m.moderation_status === 'flagged' || m.moderation_status === 'removed') });
  const preview = (id: string) => {
    const m = lastBy.get(id);
    if (!m) return null;
    const who = m.sender_id === auth.user.id ? null : (profMap.get(m.sender_id)?.display_name ?? profMap.get(m.sender_id)?.username ?? null);
    return { mine: m.sender_id === auth.user.id, sender: who, kind: m.hidden ? 'deleted' : m.kind, text: m.hidden ? '' : m.body.slice(0, 120) };
  };
  const muted = (c: { muted_until: string | null }) => Boolean(c.muted_until && c.muted_until > new Date().toISOString());

  // Build response views
  const views = convs.map((c) => {
    const convMembers = (members ?? []).filter(
      (m) => (m as unknown as { conversation_id: string }).conversation_id === c.id
    ) as unknown as Array<{ user_id: string; profiles?: { username: string; display_name: string | null } }>;

    if (c.type === 'dm') {
      const other = convMembers.find((m) => m.user_id !== auth.user.id);
      return {
        id: c.id,
        type: 'dm' as const,
        display_name: other?.profiles?.display_name ?? other?.profiles?.username ?? 'Conversation',
        last_message_at: c.last_message_at,
        my_last_read_at: c.last_read_at,
        other_user_id: other?.user_id ?? null,
        created_by: c.created_by,
        my_role: c.my_role,
        last_message: preview(c.id),
        muted: muted(c),
      };
    }

    return {
      id: c.id,
      type: 'group' as const,
      display_name: c.name ?? 'Group chat',
      last_message_at: c.last_message_at,
      my_last_read_at: c.last_read_at,
      other_user_id: null,
      created_by: c.created_by,
      my_role: c.my_role,
      last_message: preview(c.id),
      muted: muted(c),
    };
  }).sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));

  return NextResponse.json({ conversations: views, profiles: Object.fromEntries(profMap) });
}
