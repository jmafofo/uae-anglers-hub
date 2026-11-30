import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getCatchRanking } from '@/lib/catch-votes';

export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  try {
    const catches = await getCatchRanking();
    let liked: string[] = [], mine: string[] = [];
    if (catches.length && req.headers.get('authorization')) {
      const auth = await requireAuthUniversal(req);
      if (auth.ok) {
        const db = getSupabaseAdmin(), ids = catches.map(c => c.id);
        const [likes, own] = await Promise.all([
          db.from('catch_likes').select('catch_id').eq('user_id', auth.user.id).in('catch_id', ids),
          db.from('catches').select('id').eq('user_id', auth.user.id).in('id', ids),
        ]);
        liked = (likes.data ?? []).map(l => l.catch_id); mine = (own.data ?? []).map(c => c.id);
      }
    }
    return NextResponse.json({ catches, liked, mine }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return NextResponse.json({ error: 'Catches are unavailable' }, { status: 503 }); }
}
