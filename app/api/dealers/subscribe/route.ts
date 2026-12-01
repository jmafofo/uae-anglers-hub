import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getStripe } from '@/lib/stripe';
import { LIVE_SUBSCRIPTION, businessPriceProblem, dealerSignupOpen } from '@/lib/business-plan';

export const dynamic = 'force-dynamic';
async function getPlan(userId: string) {
  const { data, error } = await getSupabaseAdmin().from('profiles').select('subscription_tier,subscription_status,stripe_customer_id').eq('id', userId).single();
  if (error) throw error;
  return { active: data.subscription_tier === 'business' && data.subscription_status === 'active', customer: data.stripe_customer_id as string | null };
}

export async function GET(req: NextRequest) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  try {
    const plan = await getPlan(auth.user.id);
    return NextResponse.json({ active: plan.active, canManage: Boolean(plan.customer) });
  } catch { return NextResponse.json({ error: 'Your plan could not be loaded' }, { status: 503 }); }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  if (!dealerSignupOpen()) return NextResponse.json({ error: 'Dealer sign-up is not open yet.' }, { status: 503 });
  const userId = auth.user.id;
  try {
    const { data: covered, error: licenceError } = await getSupabaseAdmin().rpc('dealer_covered', { p_user: userId });
    if (licenceError) throw licenceError;
    // Nobody pays before their licence is approved.
    if (!covered?.length) return NextResponse.json({ error: 'Your trade licence must be approved first.' }, { status: 409 });
    const plan = await getPlan(userId);
    if (plan.active) return NextResponse.json({ error: 'You already have the Business plan.' }, { status: 409 });
    const stripe = getStripe();
    const price = await stripe.prices.retrieve(process.env.STRIPE_PRICE_BUSINESS!);
    const problem = businessPriceProblem(price);
    if (problem) { console.error('[dealer signup] refusing to charge:', problem); return NextResponse.json({ error: 'Dealer sign-up is temporarily unavailable.' }, { status: 503 }); }
    if (plan.customer) {
      const subs = await stripe.subscriptions.list({ customer: plan.customer, price: price.id, status: 'all', limit: 100 });
      if (subs.data.some(s => LIVE_SUBSCRIPTION.has(s.status))) return NextResponse.json({ error: 'You already have a Business subscription. Use “Manage billing” to update it.' }, { status: 409 });
    }
    const origin = process.env.NEXT_PUBLIC_APP_URL || 'https://uaeangler.com';
    const metadata = { userId, type: 'business' };
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: price.id, quantity: 1 }],
      ...(plan.customer ? { customer: plan.customer } : { customer_email: auth.user.email }),
      client_reference_id: userId, metadata, subscription_data: { metadata },
      success_url: `${origin}/dealers/join?checkout=complete`, cancel_url: `${origin}/dealers/join`,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error('[dealer signup]', e instanceof Error ? e.message : 'failed');
    return NextResponse.json({ error: 'Checkout could not be opened. Please try again.' }, { status: 502 });
  }
}
