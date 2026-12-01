import { NextRequest, NextResponse } from 'next/server';
import { isCronRequest } from '@/lib/cron-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getStripe } from '@/lib/stripe';
import { moveCharterMoney, paymentsOpen } from '@/lib/charter-payments';
import { sendCharterReviewAlert } from '@/lib/email';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function GET(req: NextRequest) {
  if (!isCronRequest(req.headers.get('authorization'), process.env.CRON_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!paymentsOpen()) return NextResponse.json({ ok: true, off: true });
  try { return NextResponse.json({ ok: true, ...(await moveCharterMoney(getSupabaseAdmin(), getStripe(), sendCharterReviewAlert)) }); }
  catch (e) { console.error('[charter money]', e instanceof Error ? e.message : 'failed'); return NextResponse.json({ ok: false }, { status: 503 }); }
}
