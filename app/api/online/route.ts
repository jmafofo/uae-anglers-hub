/**
 * GET  /api/online — members who are online or were active in the last 7 days, minus anyone hidden or blocked
 * POST /api/online — records that the signed-in member is here (ignored when they appear offline)
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { groupMembers, type ActivityRow } from '@/lib/online';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const { data, error } = await getSupabaseAdmin().rpc('online_members', { p_me: auth.user.id });
  if (error) {
    console.error('[online] list', error);
    return NextResponse.json({ error: 'Could not load who is online' }, { status: 503 });
  }
  return NextResponse.json(groupMembers((data ?? []) as ActivityRow[]), { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const { error } = await getSupabaseAdmin().rpc('touch_activity', { p_user: auth.user.id });
  if (error) {
    console.error('[online] touch', error);
    return NextResponse.json({ error: 'Not recorded' }, { status: 503 });
  }
  return new NextResponse(null, { status: 204 });
}
