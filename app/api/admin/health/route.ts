import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { runHealthChecks } from '@/lib/health';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Admins: test every API key and outside service. */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const { data: me } = await getSupabaseAdmin().from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  if (!me?.is_admin) return NextResponse.json({ error: 'Admins only' }, { status: 403 });
  return NextResponse.json({ checkedAt: new Date().toISOString(), checks: await runHealthChecks() });
}
