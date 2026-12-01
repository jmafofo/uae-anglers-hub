import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const { data, error } = await getSupabaseAdmin().from('weekly_update_subscribers').select('active,coast').eq('user_id', auth.user.id).maybeSingle();
  if (error) return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  return NextResponse.json({ active: data?.active ?? false, coast: data?.coast ?? 'both' });
}
const input = z.object({ active: z.boolean(), coast: z.enum(['gulf', 'oman', 'both']) });
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'Choose a coast.' }, { status: 400 });
  const db = getSupabaseAdmin(), now = new Date().toISOString(), { active, coast } = body.data;
  const { data: old, error: readError } = await db.from('weekly_update_subscribers').select('active').eq('user_id', auth.user.id).maybeSingle();
  if (readError) return NextResponse.json({ error: 'Could not save' }, { status: 503 });
  if (!old && !active) return NextResponse.json({ ok: true });
  const { error } = await db.from('weekly_update_subscribers').upsert({
    user_id: auth.user.id, active, coast,
    ...(active && !old?.active ? { consented_at: now, unsubscribed_at: null } : {}),
    ...(!active && old?.active ? { unsubscribed_at: now } : {}),
  }, { onConflict: 'user_id' });
  if (error) return NextResponse.json({ error: 'Could not save' }, { status: 503 });
  return NextResponse.json({ ok: true });
}
