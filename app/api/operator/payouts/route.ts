import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getStripe } from '@/lib/stripe';
import { paymentsOpen } from '@/lib/charter-payments';

/** Opens Stripe's own form for the operator's identity and bank details. UAEAngler never sees or stores them. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  if (!paymentsOpen()) return NextResponse.json({ error: 'Payouts are not open yet.' }, { status: 503 });
  const db = getSupabaseAdmin(), me = auth.user.id;
  const { data: op, error } = await db.from('charter_operators').select('status,stripe_account_id').eq('user_id', me).maybeSingle();
  if (error) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  if (op?.status !== 'approved') return NextResponse.json({ error: 'Your business must be approved first.' }, { status: 409 });
  try {
    const stripe = getStripe(), site = process.env.NEXT_PUBLIC_APP_URL || 'https://uaeangler.com';
    let account = op.stripe_account_id as string | null;
    if (!account) {
      // UAE operators can only receive transfers; Stripe refuses card_payments for them.
      // Payouts are manual so a share is released only when the booking can no longer be refunded.
      const a = await stripe.accounts.create({ type: 'custom', country: 'AE', email: auth.user.email, capabilities: { transfers: { requested: true } }, settings: { payouts: { schedule: { interval: 'manual' } } }, metadata: { operatorId: me } }, { idempotencyKey: `charter-account-${me}` });
      const { data, error: e } = await db.from('charter_operators').update({ stripe_account_id: a.id }).eq('user_id', me).is('stripe_account_id', null).select('user_id');
      if (e || !data.length) return NextResponse.json({ error: 'Please try again.' }, { status: 409 });
      account = a.id;
    }
    const link = await stripe.accountLinks.create({ account, type: 'account_onboarding', refresh_url: `${site}/operator`, return_url: `${site}/operator`, collection_options: { fields: 'eventually_due' } });
    return NextResponse.json({ url: link.url });
  } catch (e) {
    console.error('[operator payouts]', e instanceof Error ? e.message : 'failed');
    return NextResponse.json({ error: 'Stripe could not be opened. Please try again later.' }, { status: 502 });
  }
}
