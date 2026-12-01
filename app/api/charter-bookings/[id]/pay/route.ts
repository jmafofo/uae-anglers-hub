import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getStripe } from '@/lib/stripe';
import { depositSession, feeToRecover, paymentsOpen } from '@/lib/charter-payments';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  if (!paymentsOpen()) return NextResponse.json({ error: 'Payment is not open yet.' }, { status: 503 });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  const db = getSupabaseAdmin();
  const { data: b, error } = await db.from('charter_bookings').select('id,ref,boat_name,trip_name,deposit_fils,commission_fils,status,expires_at,operator_id').eq('id', id.data).eq('guest_id', auth.user.id).maybeSingle();
  if (error) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  if (!b) return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  const [op, old] = await Promise.all([db.from('charter_operators').select('stripe_account_id,payouts_ready,status,owed_fils').eq('user_id', b.operator_id).maybeSingle(), db.from('charter_payments').select('stripe_session_id,paid_at').eq('booking_id', b.id).maybeSingle()]);
  if (op.error || old.error) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  if (!op.data?.stripe_account_id || !op.data.payouts_ready || op.data.status !== 'approved') return NextResponse.json({ error: 'This operator cannot take deposits yet.' }, { status: 409 });
  if (old.data?.paid_at) return NextResponse.json({ error: 'The deposit is already paid.' }, { status: 409 });
  try {
    const stripe = getStripe();
    if (old.data) {
      const s = await stripe.checkout.sessions.retrieve(old.data.stripe_session_id);
      if (s.status === 'open' && s.url) return NextResponse.json({ url: s.url });
      if (s.status === 'complete') return NextResponse.json({ error: 'Your payment is being confirmed. Reload in a moment.' }, { status: 409 });
    }
    const recovered = feeToRecover(op.data.owed_fils, b.deposit_fils, b.commission_fils);
    const params2 = depositSession(b, op.data.stripe_account_id, auth.user.email, process.env.NEXT_PUBLIC_APP_URL || 'https://uaeangler.com', Date.now(), recovered);
    const s = await stripe.checkout.sessions.create(params2);
    const row = { booking_id: b.id, stripe_session_id: s.id, stripe_account_id: op.data.stripe_account_id, amount_fils: b.deposit_fils, transfer_fils: b.deposit_fils - b.commission_fils - recovered, fee_recovered_fils: recovered };
    const { data: saved, error: saveError } = old.data ? await db.from('charter_payments').update(row).eq('booking_id', b.id).eq('stripe_session_id', old.data.stripe_session_id).is('paid_at', null).select('booking_id') : await db.from('charter_payments').insert(row).select('booking_id');
    if (saveError || !saved?.length) { await stripe.checkout.sessions.expire(s.id).catch(() => {}); return NextResponse.json({ error: 'Please try again.' }, { status: 409 }); }
    return NextResponse.json({ url: s.url });
  } catch (e) {
    console.error('[charter pay]', e instanceof Error ? e.message : 'failed');
    const known = e instanceof Error && e.message.startsWith('Too little time');
    return NextResponse.json({ error: known ? (e as Error).message : 'Payment could not be opened. You have not been charged.' }, { status: known ? 409 : 502 });
  }
}
