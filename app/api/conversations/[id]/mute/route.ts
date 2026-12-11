/** POST /api/conversations/:id/mute  { hours } — 8, 168 (a week), 0 = unmute, -1 = until turned back on. */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const hours = Number((await req.json().catch(() => ({}))).hours);
  if (![0, 8, 168, -1].includes(hours)) return NextResponse.json({ error: 'Choose how long' }, { status: 400 });
  const until = hours === 0 ? null : hours === -1 ? '9999-12-31T00:00:00Z' : new Date(Date.now() + hours * 3600000).toISOString();
  const { data, error } = await getSupabaseAdmin().from('conversation_members').update({ muted_until: until })
    .eq('conversation_id', id).eq('user_id', auth.user.id).select('muted_until').maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not change' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  return NextResponse.json({ muted_until: data.muted_until });
}
