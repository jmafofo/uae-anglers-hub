/** POST /api/conversations/:id/read — the signed-in member has read this conversation up to now. */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const { error } = await getSupabaseAdmin().from('conversation_members')
    .update({ last_read_at: new Date().toISOString() }).eq('conversation_id', id).eq('user_id', auth.user.id);
  if (error) return NextResponse.json({ error: 'Could not update' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
