import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { isRegistered } from '@/lib/marinas';

/**
 * GET /api/charters/:slug
 * Get a single charter by slug.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = getSupabaseAdmin();

  const { data, error } = await admin
    .from('charters')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (error) {
    console.error('[charters] detail', error);
    return NextResponse.json({ error: 'Failed to load charter' }, { status: 500 });
  }

  if (!data || !isRegistered(data)) {
    return NextResponse.json({ error: 'Charter not found' }, { status: 404 });
  }

  return NextResponse.json({ charter: data });
}
