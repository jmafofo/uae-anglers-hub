import { MODEL_FAST, MODEL_VISION } from './ai-models';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export type Check = { name: string; uses: string; status: 'ok' | 'fail' | 'missing'; detail: string };

const env = (k: string) => (process.env[k] ?? '').trim();
/** Describes a saved key without revealing it: its public prefix and length. */
function shape(key: string, expected: string | string[]) {
  const want = Array.isArray(expected) ? expected : [expected];
  const prefix = key.match(/^[a-z]+[_-](?:[a-z]+[_-])?/i)?.[0] ?? key.slice(0, 3);
  const ok = want.some(w => key.startsWith(w));
  return ` Saved key starts with "${prefix}" and is ${key.length} characters${ok ? '' : `; it should start with "${want.join('" or "')}"`}.`;
}
const short = (s: string) => s.replace(/\s+/g, ' ').slice(0, 160);

async function call(url: string, init: RequestInit): Promise<{ ok: boolean; status: number; body: string }> {
  try {
    const r = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    return { ok: r.ok, status: r.status, body: await r.text() };
  } catch (e) {
    return { ok: false, status: 0, body: e instanceof Error ? e.message : 'network error' };
  }
}

function errorText(body: string) {
  try { const j = JSON.parse(body); return short(j.error?.message ?? j.message ?? j.error ?? body); } catch { return short(body); }
}

/** The AI models the site calls, by feature. */
const MODELS: [string, string][] = [
  [MODEL_VISION, 'Fish identification and water pollution check'],
  [MODEL_FAST, 'Fishing assistant, translations and photo checks'],
];

/** Tests every outside service with a tiny real request. Never returns a key. */
export async function runHealthChecks(): Promise<Check[]> {
  const out: Check[] = [];

  const ak = env('ANTHROPIC_API_KEY');
  for (const [model, uses] of MODELS) {
    if (!ak) { out.push({ name: `Anthropic AI (${model})`, uses, status: 'missing', detail: 'ANTHROPIC_API_KEY is not set' }); continue; }
    const r = await call('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': ak, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 64, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'ping' }] }),
    });
    out.push({ name: `Anthropic AI (${model})`, uses, status: r.ok ? 'ok' : 'fail', detail: r.ok ? 'Key accepted, model answered' : `HTTP ${r.status}: ${errorText(r.body)}.${shape(ak, 'sk-ant-')}` });
  }

  const sk = env('STRIPE_SECRET_KEY');
  if (!sk) out.push({ name: 'Stripe', uses: 'Payments', status: 'missing', detail: 'STRIPE_SECRET_KEY is not set' });
  else {
    const r = await call('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${sk}` } });
    out.push({ name: 'Stripe', uses: 'Payments', status: r.ok ? 'ok' : 'fail', detail: r.ok ? `Key accepted (${/^(sk|rk)_live_/.test(sk) ? 'live' : 'test'} mode)` : `HTTP ${r.status}: ${errorText(r.body)}.${shape(sk, ['sk_live_', 'rk_live_'])}` });
    for (const [k, uses] of [['STRIPE_PRICE_OCEAN_SENTINEL', 'Premium AED 14.99 a month'], ['STRIPE_PRICE_BUSINESS', 'Dealer plan']] as const) {
      const id = env(k);
      if (!id) { out.push({ name: k, uses, status: 'missing', detail: 'Not set' }); continue; }
      const p = await call(`https://api.stripe.com/v1/prices/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${sk}` } });
      let detail = `HTTP ${p.status}: ${errorText(p.body)}`;
      if (p.ok) { const j = JSON.parse(p.body); detail = `${j.active ? 'Active' : 'INACTIVE'}: ${(j.unit_amount / 100).toFixed(2)} ${String(j.currency).toUpperCase()} per ${j.recurring?.interval ?? 'payment'}`; }
      out.push({ name: k, uses, status: p.ok && JSON.parse(p.body).active ? 'ok' : 'fail', detail });
    }
  }
  const wh = env('STRIPE_WEBHOOK_SECRET');
  out.push({ name: 'Stripe webhook secret', uses: 'Confirming payments', status: !wh ? 'missing' : wh.startsWith('whsec_') ? 'ok' : 'fail', detail: !wh ? 'Not set' : wh.startsWith('whsec_') ? 'Set (format looks right)' : 'Set, but does not start with whsec_' });

  try {
    const { count, error } = await getSupabaseAdmin().from('profiles').select('id', { count: 'exact', head: true });
    out.push({ name: 'Supabase', uses: 'Database and sign-in', status: error ? 'fail' : 'ok', detail: error ? short(error.message) : `Connected, ${count} members` });
  } catch (e) {
    out.push({ name: 'Supabase', uses: 'Database and sign-in', status: 'fail', detail: e instanceof Error ? short(e.message) : 'failed' });
  }

  const rk = env('RESEND_API_KEY');
  if (!rk) out.push({ name: 'Resend', uses: 'Emails', status: 'missing', detail: 'RESEND_API_KEY is not set' });
  else {
    const r = await call('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${rk}` } });
    let detail = `HTTP ${r.status}: ${errorText(r.body)}`;
    if (r.ok) { const d = (JSON.parse(r.body).data ?? []) as { name: string; status: string }[]; detail = d.length ? d.map(x => `${x.name} ${x.status}`).join(', ') : 'Key accepted'; }
    // A sending-only key cannot list domains: that still proves the key exists and is valid.
    const restricted = r.status === 401 && /restricted/i.test(r.body);
    out.push({ name: 'Resend', uses: 'Emails', status: r.ok || restricted ? 'ok' : 'fail', detail: restricted ? 'Sending-only key accepted' : detail });
  }

  const gm = env('GOOGLE_MAPS_API_KEY');
  // Optional: no page calls /api/spot-photo today (spot photos come from Wikimedia Commons).
  if (!gm) out.push({ name: 'Google Maps', uses: 'Optional, not used by any page yet', status: 'ok', detail: 'Not needed: spot photos come from Wikimedia Commons' });
  else {
    const r = await call(`https://maps.googleapis.com/maps/api/geocode/json?address=Dubai&key=${encodeURIComponent(gm)}`, {});
    const s = r.ok ? JSON.parse(r.body).status : `HTTP ${r.status}`;
    out.push({ name: 'Google Maps', uses: 'Spot photos from Google', status: s === 'OK' ? 'ok' : 'fail', detail: s === 'OK' ? 'Key accepted' : String(s) });
  }

  const om = await call('https://api.open-meteo.com/v1/forecast?latitude=25.2&longitude=55.3&hourly=wind_speed_10m&forecast_days=1', {});
  out.push({ name: 'Open-Meteo', uses: 'Weather, tides, biting index', status: om.ok ? 'ok' : 'fail', detail: om.ok ? (env('OPEN_METEO_API_KEY') ? 'Answering (paid key set)' : 'Answering (free service, no key: needs a paid plan for commercial use)') : `HTTP ${om.status}` });

  for (const [k, uses] of [['CRON_SECRET', 'Scheduled jobs'], ['PUSH_WEBHOOK_SECRET', 'Phone notifications']] as const) {
    const v = env(k);
    out.push({ name: k, uses, status: !v ? 'missing' : v.length >= 16 ? 'ok' : 'fail', detail: !v ? 'Not set' : v.length >= 16 ? 'Set' : 'Set, but shorter than 16 characters' });
  }
  return out;
}
