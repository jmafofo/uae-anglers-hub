/**
 * GET /api/ai-allowance — what the signed-in angler has left of each AI
 * feature this period, and whether Premium is on. The app shows it on
 * Profile and before a scan; it never shows a price or a payment link.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getAllowance, type AiFeature } from '@/lib/premium';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  try {
    const { data } = await getSupabaseAdmin().from('profiles').select('ocean_sentinel_premium,is_admin').eq('id', auth.user.id).maybeSingle();
    const flags = { premium: data?.ocean_sentinel_premium === true, admin: data?.is_admin === true };
    const features: AiFeature[] = ['identify', 'pollution', 'assistant'];
    const list = await Promise.all(features.map(f => getAllowance(auth.user.id, f, flags)));
    return NextResponse.json(
      { premium: flags.premium, features: Object.fromEntries(list.map(a => [a.feature, a])) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    console.error('[ai-allowance]', err);
    return NextResponse.json({ error: 'Could not read your allowance' }, { status: 500 });
  }
}
