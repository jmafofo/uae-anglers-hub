import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { bookingsOpen } from '@/lib/charter-bookings';

/** UAE dates in the next year on which the boat is blocked or already out. The database checks again at booking. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, db = getSupabaseAdmin(), now = new Date().toISOString();
  const { data: c, error } = await db.from('charters').select('id').eq('slug', slug).eq('status', 'published').maybeSingle();
  if (error) return NextResponse.json({ error: 'Availability could not be checked.' }, { status: 503 });
  if (!c) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const [blocks, taken] = await Promise.all([
    db.from('charter_blocks').select('starts_on,ends_on').eq('charter_id', c.id).gte('ends_on', now.slice(0, 10)),
    db.from('charter_bookings').select('starts_at,ends_at,status,expires_at').eq('charter_id', c.id).in('status', ['accepted', 'confirmed']).gt('ends_at', now),
  ]);
  if (blocks.error || taken.error) return NextResponse.json({ error: 'Availability could not be checked.' }, { status: 503 });
  return NextResponse.json({ open: bookingsOpen(), blocked: blocks.data, taken: taken.data.filter(t => t.status === 'confirmed' || (t.expires_at ?? '') > now).map(t => ({ from: t.starts_at, to: t.ends_at })) });
}
