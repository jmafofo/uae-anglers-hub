/**
 * GET   /api/conversations/:id/settings
 *   → { type, name, description, is_public, emirate, member_count, muted_until, my_role, invite_code (admins) }
 * PATCH /api/conversations/:id/settings  (group admins)
 *   { name?, description?, is_public?, emirate?, invite?: 'new' | 'off' }
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { EMIRATES } from '@/lib/emirates';
import { newInviteCode } from '@/lib/chat';
import { membership } from '@/lib/chat-load';

const COLS = 'type, name, description, is_public, emirate, invite_code';

async function view(id: string, me: { role: string; muted_until: string | null }) {
  const db = getSupabaseAdmin();
  const [{ data: c }, { count }] = await Promise.all([
    db.from('conversations').select(COLS).eq('id', id).single(),
    db.from('conversation_members').select('user_id', { count: 'exact', head: true }).eq('conversation_id', id),
  ]);
  if (!c) return null;
  return { ...c, invite_code: me.role === 'admin' ? c.invite_code : undefined, member_count: count ?? 0, muted_until: me.muted_until, my_role: me.role };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const me = await membership(getSupabaseAdmin(), id, auth.user.id);
  if (!me) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  const v = await view(id, me);
  return v ? NextResponse.json(v) : NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const db = getSupabaseAdmin();
  const me = await membership(db, id, auth.user.id);
  if (!me) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  const { data: conv } = await db.from('conversations').select('type').eq('id', id).single();
  if (conv?.type !== 'group' || me.role !== 'admin') return NextResponse.json({ error: 'Only group admins can change this' }, { status: 403 });

  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  if (typeof b.name === 'string') {
    const name = b.name.trim().slice(0, 80);
    if (!name) return NextResponse.json({ error: 'Group name is required' }, { status: 400 });
    patch.name = name;
  }
  if (typeof b.description === 'string') patch.description = b.description.trim().slice(0, 300) || null;
  if (typeof b.is_public === 'boolean') patch.is_public = b.is_public;
  if (b.emirate === null || (typeof b.emirate === 'string' && EMIRATES.some(e => e.slug === b.emirate))) patch.emirate = b.emirate;
  if (b.invite === 'new') patch.invite_code = newInviteCode();
  if (b.invite === 'off') patch.invite_code = null;
  if (!Object.keys(patch).length) return NextResponse.json({ error: 'Nothing to change' }, { status: 400 });
  const { error } = await db.from('conversations').update(patch).eq('id', id);
  if (error) return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  return NextResponse.json(await view(id, me));
}
