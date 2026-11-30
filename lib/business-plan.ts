export const BUSINESS_PRICE_FILS = 29900;
export const BUSINESS_PRICE_LABEL = `AED ${BUSINESS_PRICE_FILS / 100}`;

type PlanPrice = { active: boolean; currency: string; unit_amount: number | null; type: string; recurring: { interval: string; interval_count: number; usage_type: string } | null };
/** Why this Stripe price must not be charged, or null when it is exactly what the page advertises. */
export function businessPriceProblem(p: PlanPrice): string | null {
  if (!p.active) return 'price is not active';
  if (p.currency !== 'aed') return 'price is not in AED';
  if (p.unit_amount !== BUSINESS_PRICE_FILS) return 'amount differs from the advertised price';
  if (p.type !== 'recurring' || p.recurring?.interval !== 'month' || p.recurring.interval_count !== 1 || p.recurring.usage_type !== 'licensed') return 'price is not a plain monthly subscription';
  return null;
}
/** Subscription states that would mean a second subscription double-bills the dealer. */
export const LIVE_SUBSCRIPTION = new Set(['active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete']);

/** Every setting must be present, so a half-finished setup can never take money. */
export function dealerSignupOpen(env: Record<string, string | undefined> = process.env) {
  return env.DEALER_SIGNUP_ENABLED === 'true' && Boolean(env.STRIPE_PRICE_BUSINESS);
}
