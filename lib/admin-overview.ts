export type Member = { id: string; email: string; name: string | null; username: string | null; joined: string; confirmed: boolean; lastSignIn: string | null; method: string; plan: 'business' | 'ocean_sentinel' | 'free' };
export type Attention = { key: string; label: string; count: number | null; href?: string };

const DAY = 86400000;
/** Start of the day in the UAE (UTC+4, no daylight saving), `daysAgo` days back. */
export function uaeDayStart(now = Date.now(), daysAgo = 0) {
  return Math.floor((now + 4 * 3600000) / DAY) * DAY - 4 * 3600000 - daysAgo * DAY;
}
export function memberStats(members: Array<Pick<Member, 'joined' | 'confirmed' | 'lastSignIn'>>, now = Date.now()) {
  const since = (d: number) => (t: string | null) => t !== null && Date.parse(t) >= d;
  return {
    total: members.length,
    today: members.filter(m => since(uaeDayStart(now))(m.joined)).length,
    week: members.filter(m => since(now - 7 * DAY)(m.joined)).length,
    month: members.filter(m => since(now - 30 * DAY)(m.joined)).length,
    unconfirmed: members.filter(m => !m.confirmed).length,
    active: members.filter(m => since(now - 30 * DAY)(m.lastSignIn)).length,
  };
}
/** What needs a person: problems first, and anything that could not be checked is never shown as fine. */
export function needsAttention(items: Attention[]) {
  return items.filter(i => i.count === null || i.count > 0).sort((a, b) => Number(b.count === null) - Number(a.count === null) || (b.count ?? 0) - (a.count ?? 0));
}
export type Setup = { label: string; ok: boolean; note: string };
/** Reports only whether each setting exists; values never leave the server. */
export function setupChecks(env: Record<string, string | undefined>): Setup[] {
  const has = (...k: string[]) => k.every(x => Boolean(env[x]));
  const live = env.STRIPE_SECRET_KEY?.startsWith('sk_live_') || env.STRIPE_SECRET_KEY?.startsWith('rk_live_');
  return [
    { label: 'Stripe payments', ok: has('STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET') && Boolean(live), note: !has('STRIPE_SECRET_KEY') ? 'No Stripe key is set, so nothing can be charged' : !live ? 'A test key is set' : !has('STRIPE_WEBHOOK_SECRET') ? 'The webhook secret is missing' : 'Connected' },
    { label: 'Dealer sign-up', ok: env.DEALER_SIGNUP_ENABLED === 'true' && has('STRIPE_PRICE_BUSINESS'), note: env.DEALER_SIGNUP_ENABLED === 'true' && has('STRIPE_PRICE_BUSINESS') ? 'Open' : 'Closed' },
    { label: 'Shop checkout', ok: env.COMMERCE_CHECKOUT_ENABLED === 'true', note: env.COMMERCE_CHECKOUT_ENABLED === 'true' ? 'Open' : 'Closed' },
    { label: 'Email sending', ok: has('RESEND_API_KEY'), note: has('RESEND_API_KEY') ? 'Connected' : 'No email key is set' },
    { label: 'Scheduled reminders', ok: has('CRON_SECRET'), note: has('CRON_SECRET') ? 'Protected' : 'The secret is missing, so they do not run' },
    { label: 'Phone push', ok: has('PUSH_WEBHOOK_SECRET'), note: has('PUSH_WEBHOOK_SECRET') ? 'Secret set' : 'The secret is missing' },
  ];
}
