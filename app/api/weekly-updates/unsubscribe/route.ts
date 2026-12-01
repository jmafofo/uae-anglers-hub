import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/** One click from a mail app or the button. POST only, so link scanners cannot unsubscribe anyone. */
export async function POST(req: NextRequest) {
  const token = z.uuid().safeParse(req.nextUrl.searchParams.get('u'));
  if (token.success) {
    const { error } = await getSupabaseAdmin().from('weekly_update_subscribers').update({ active: false, unsubscribed_at: new Date().toISOString() }).eq('token', token.data).eq('active', true);
    if (error) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  }
  return NextResponse.json({ ok: true }); // never says whether a link was real
}
