import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { estimateCostUsd, type TokenUsage } from '@/lib/ai-models';

/**
 * Ocean Sentinel AI allowance (decided 2026-12-17): everything that costs us
 * nothing is free; the AI features come with a free allowance, and Premium
 * (paid on the website only) raises it to a fair-use cap. Every AI call is
 * written to ai_usage with its tokens, so the allowance and the real cost
 * come from the same ledger. Admins are never limited, so they can test.
 */
export type AiFeature = 'identify' | 'pollution' | 'assistant';
type Period = 'day' | 'month';

export const FREE_ALLOWANCE: Record<AiFeature, { count: number; per: Period }> = {
  identify: { count: 5, per: 'month' },
  pollution: { count: 5, per: 'month' },
  assistant: { count: 10, per: 'day' },
};
/** One extra free fish ID for each catch logged with a photo this month, up to this many. */
export const CATCH_BONUS_MAX = 5;
export const PREMIUM_FAIR_USE: Record<AiFeature, { count: number; per: Period }> = {
  identify: { count: 300, per: 'month' },
  pollution: { count: 100, per: 'month' },
  assistant: { count: 200, per: 'day' },
};

const DUBAI_OFFSET_MS = 4 * 3600_000; // UAE time, no daylight saving

/** Start of the current day or month in UAE time, and when the next one starts (both UTC). */
export function periodBounds(per: Period, now = new Date()): { start: Date; resetsAt: Date } {
  const local = new Date(now.getTime() + DUBAI_OFFSET_MS);
  const y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate();
  const startLocal = per === 'day' ? Date.UTC(y, m, d) : Date.UTC(y, m, 1);
  const nextLocal = per === 'day' ? Date.UTC(y, m, d + 1) : Date.UTC(y, m + 1, 1);
  return { start: new Date(startLocal - DUBAI_OFFSET_MS), resetsAt: new Date(nextLocal - DUBAI_OFFSET_MS) };
}

export type Allowance = {
  feature: AiFeature;
  premium: boolean;
  unlimited: boolean;
  used: number;
  allowance: number;
  remaining: number;
  per: Period;
  resetsAt: string;
};

async function profileFlags(userId: string): Promise<{ premium: boolean; admin: boolean }> {
  const { data } = await getSupabaseAdmin().from('profiles').select('ocean_sentinel_premium,is_admin').eq('id', userId).maybeSingle();
  return { premium: data?.ocean_sentinel_premium === true, admin: data?.is_admin === true };
}

export async function getAllowance(userId: string, feature: AiFeature, flags?: { premium: boolean; admin: boolean }): Promise<Allowance> {
  const { premium, admin } = flags ?? await profileFlags(userId);
  const rule = premium ? PREMIUM_FAIR_USE[feature] : FREE_ALLOWANCE[feature];
  const { start, resetsAt } = periodBounds(rule.per);
  const sb = getSupabaseAdmin();
  const { count } = await sb.from('ai_usage').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('feature', feature).eq('ok', true).gte('created_at', start.toISOString());
  let allowance = rule.count;
  if (!premium && feature === 'identify') {
    const { count: catches } = await sb.from('catches').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).gte('created_at', start.toISOString()).not('photo_url', 'is', null);
    allowance += Math.min(CATCH_BONUS_MAX, catches ?? 0);
  }
  const used = count ?? 0;
  return {
    feature, premium, unlimited: admin, used, allowance,
    remaining: admin ? allowance : Math.max(0, allowance - used),
    per: rule.per, resetsAt: resetsAt.toISOString(),
  };
}

/** Null when the call may go ahead; otherwise the 402 (free allowance used) or 429 (Premium fair use) to return. */
export async function aiAllowanceGate(userId: string, feature: AiFeature): Promise<NextResponse | null> {
  let a: Allowance;
  try {
    a = await getAllowance(userId, feature);
  } catch (err) {
    console.error('[ai allowance] check failed, allowing the call:', err);
    return null;
  }
  if (a.unlimited || a.remaining > 0) return null;
  const body = {
    error: a.premium ? 'Fair-use limit reached for this period.' : 'Free allowance used for this period.',
    allowanceUsed: true,
    premiumRequired: !a.premium,
    feature, used: a.used, allowance: a.allowance, per: a.per, resetsAt: a.resetsAt,
  };
  return NextResponse.json(body, { status: a.premium ? 429 : 402 });
}

/** Write one AI call to the ledger. Never throws: a failed write must not break the answer. */
export async function recordAiUsage(userId: string, feature: AiFeature, model: string, usage: TokenUsage | null | undefined, ok = true): Promise<void> {
  try {
    const { error } = await getSupabaseAdmin().from('ai_usage').insert({
      user_id: userId, feature, ok, model,
      input_tokens: usage?.input_tokens ?? null,
      output_tokens: usage?.output_tokens ?? null,
      cache_read_tokens: usage?.cache_read_input_tokens ?? null,
      cache_write_tokens: usage?.cache_creation_input_tokens ?? null,
      cost_usd: estimateCostUsd(model, usage),
    });
    if (error) console.warn('[ai usage] insert failed:', error.message);
  } catch (err) {
    console.warn('[ai usage] insert threw:', err);
  }
}
