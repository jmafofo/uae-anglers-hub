import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PREMIUM_PRICE } from '@/lib/ocean-sentinel';

/** Features that call the AI are for Ocean Sentinel Premium members only. */
export async function premiumRequired(sb: SupabaseClient, userId: string, feature: string): Promise<NextResponse | null> {
  const { data } = await sb.from('profiles').select('ocean_sentinel_premium').eq('id', userId).maybeSingle();
  if (data?.ocean_sentinel_premium === true) return null;
  return NextResponse.json({
    error: `${feature} is part of Ocean Sentinel Premium.`,
    premiumRequired: true,
    upgrade: `Subscribe at uaeangler.com/ocean-sentinel (${PREMIUM_PRICE}). Premium turns on in the app as soon as payment is received.`,
  }, { status: 402 });
}
