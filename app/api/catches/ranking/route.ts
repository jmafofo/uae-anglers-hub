import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getCatchRanking } from '@/lib/catch-votes';

export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  try {
    const catches = await getCatchRanking();
    let liked: string[] = [];
    if (catches.length && req.headers.get('authorization')) {
      const auth = await requireAuthUniversal(req);
      if (auth.ok) liked = ((await getSupabaseAdmin().from('catch_likes').select('catch_id').eq('user_id', auth.user.id).in('catch_id', catches.map(c => c.id))).data ?? []).map(l => l.catch_id);
    }
    return NextResponse.json({ catches, liked }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return NextResponse.json({ error: 'Catches are unavailable' }, { status: 503 }); }
}
