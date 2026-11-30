import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getStripe } from '@/lib/stripe';

/** Stripe's own page for cards, invoices and cancelling. Stays available even when sign-up is closed. */
export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  const { data } = await getSupabaseAdmin().from('profiles').select('stripe_customer_id').eq('id', auth.user.id).maybeSingle();
  if (!data?.stripe_customer_id) return NextResponse.json({ error: 'No billing account found.' }, { status: 404 });
  try {
    const session = await getStripe().billingPortal.sessions.create({ customer: data.stripe_customer_id, return_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://uaeangler.com'}/dealers/join` });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error('[dealer portal]', e instanceof Error ? e.message : 'failed');
    return NextResponse.json({ error: 'Billing could not be opened. Please email info@uaeangler.com.' }, { status: 502 });
  }
}
