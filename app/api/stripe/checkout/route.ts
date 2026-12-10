import { NextRequest, NextResponse } from 'next/server';
import { getStripe } from '@/lib/stripe';
import { createClient } from '@supabase/supabase-js';
import { PREMIUM_YEARLY_FILS } from '@/lib/ocean-sentinel';

function adminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}

/**
 * Returns either `{ customer: id }` if this profile is already linked to a
 * Stripe Customer, or `{ customer_email: email }` so Stripe creates one and
 * the webhook persists it on checkout.session.completed.
 *
 * Reads via the service role because the user's own anon client would bump
 * into the updated RLS policy that blocks `stripe_customer_id` reads by
 * design (the column is billing metadata, not profile content).
 */
async function resolveCustomerParam(
  userId: string,
  email: string | null | undefined,
): Promise<{ customer: string } | { customer_email: string | undefined }> {
  const { data } = await adminSupabase()
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', userId)
    .maybeSingle();
  if (data?.stripe_customer_id) return { customer: data.stripe_customer_id };
  return { customer_email: email ?? undefined };
}

export async function POST(req: NextRequest) {
  // ── Verify user session ───────────────────────────────────────
  const auth = req.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const token = auth.slice(7);

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { type, qty = 1, listingId, plan } = await req.json();
  const userId = user.id;
  const origin = req.headers.get('origin') ?? 'https://uaeangler.com';
  const customerParam = await resolveCustomerParam(userId, user.email);

  // ── Create Stripe Checkout session by type ────────────────────
  if (type === 'ocean_sentinel') {
    const priceId = process.env.STRIPE_PRICE_OCEAN_SENTINEL;
    if (!priceId) {
      return NextResponse.json(
        { error: 'Missing env var STRIPE_PRICE_OCEAN_SENTINEL' },
        { status: 500 }
      );
    }
    const stripe = getStripe();
    // The yearly plan is the same Premium product, billed once a year.
    let lineItem: { price: string; quantity: number } | { price_data: { currency: string; product: string; unit_amount: number; recurring: { interval: 'year' } }; quantity: number };
    if (plan === 'year') {
      const monthly = await stripe.prices.retrieve(priceId);
      const product = typeof monthly.product === 'string' ? monthly.product : monthly.product.id;
      lineItem = { price_data: { currency: 'aed', product, unit_amount: PREMIUM_YEARLY_FILS, recurring: { interval: 'year' } }, quantity: 1 };
    } else {
      lineItem = { price: priceId, quantity: 1 };
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [lineItem],
      success_url: `${origin}/ocean-sentinel?subscribed=1`,
      cancel_url: `${origin}/ocean-sentinel#pricing`,
      ...customerParam,
      metadata: { userId, type: 'ocean_sentinel', plan: plan === 'year' ? 'year' : 'month' },
      subscription_data: { metadata: { userId, type: 'ocean_sentinel', plan: plan === 'year' ? 'year' : 'month' } },
    });
    return NextResponse.json({ url: session.url });
  }

  if (type === 'slots') {
    const slots = Math.max(1, Math.min(50, Number(qty)));
    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'aed',
          unit_amount: 500, // AED 5 = 500 fils
          product_data: {
            name: `Extra Listing Slot${slots > 1 ? 's' : ''}`,
            description: `Add ${slots} extra listing slot${slots > 1 ? 's' : ''} to your Free account`,
          },
        },
        quantity: slots,
      }],
      success_url: `${origin}/shop/create?slots_added=${slots}`,
      cancel_url: `${origin}/shop/create`,
      ...customerParam,
      metadata: { userId, type: 'slots', qty: String(slots) },
    });

    return NextResponse.json({ url: session.url });
  }

  if (type === 'boost') {
    if (!listingId) {
      return NextResponse.json({ error: 'listingId required for boost' }, { status: 400 });
    }
    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'aed',
          unit_amount: 2000, // AED 20 = 2000 fils
          product_data: {
            name: 'Boosted Listing — 7 Days',
            description: 'Pin your listing to the top of the marketplace for 7 days',
          },
        },
        quantity: 1,
      }],
      success_url: `${origin}/shop/${listingId}?boosted=1`,
      cancel_url: `${origin}/shop/${listingId}`,
      ...customerParam,
      metadata: { userId, type: 'boost', listingId },
    });

    return NextResponse.json({ url: session.url });
  }

  return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
}
