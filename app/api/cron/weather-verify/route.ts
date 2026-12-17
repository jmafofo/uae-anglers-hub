import { NextRequest, NextResponse } from 'next/server';
import { isCronRequest } from '@/lib/cron-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { forecastUrl, metarUrl, parseForecasts, parseMetars } from '@/lib/weather-verify';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const UA = { 'User-Agent': 'UAEAngler forecast verification (uaeangler.com)' };

/**
 * Hourly at :05. Saves the latest airport reports; at 02:05 and 14:05 UTC
 * (06:05 and 18:05 UAE, when anglers plan) also saves the forecasts for the
 * same points (or at the next hour if that failed). Forecasts are kept 45 days.
 */
export async function GET(req: NextRequest) {
  if (!isCronRequest(req.headers.get('authorization'), process.env.CRON_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = getSupabaseAdmin();
  const now = new Date();
  const result: Record<string, unknown> = {};

  try {
    const r = await fetch(metarUrl(), { headers: UA, cache: 'no-store', signal: AbortSignal.timeout(20_000) });
    const obs = r.ok ? parseMetars(await r.json()) : [];
    if (obs.length) {
      const { error } = await db.from('weather_obs').upsert(obs, { onConflict: 'station,obs_time', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    result.obs = obs.length;
  } catch (e) { console.error('[weather-verify] metar', e); result.obs = 'error'; }

  const hour = now.getUTCHours();
  // Due at 02 and 14 UTC; if that run failed, any later hour catches up.
  const { data: last } = await db.from('weather_fc').select('issued_at').order('issued_at', { ascending: false }).limit(1);
  const lastIssued = last?.[0]?.issued_at ? Date.parse(last[0].issued_at) : 0;
  const due = hour === 2 || hour === 14 || now.getTime() - lastIssued > 12.5 * 3_600_000;
  if (due) {
    try {
      const issued = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour));
      const t0 = Date.now();
      const r = await fetch(forecastUrl(), { headers: UA, cache: 'no-store', signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error(`open-meteo ${r.status}`);
      const rows = parseForecasts(await r.json(), issued);
      console.log(`[weather-verify] forecast fetched ${rows.length} rows in ${Date.now() - t0} ms`);
      for (let i = 0; i < rows.length; i += 1000) {
        const { error } = await db.from('weather_fc').upsert(rows.slice(i, i + 1000), { onConflict: 'station,model,issued_at,valid_time', ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
      result.forecasts = rows.length;
      console.log(`[weather-verify] forecast saved in ${Date.now() - t0} ms`);
      if (hour === 2) await db.from('weather_fc').delete().lt('issued_at', new Date(now.getTime() - 45 * 86_400_000).toISOString());
    } catch (e) { console.error('[weather-verify] forecast', e); result.forecasts = 'error'; }
  }
  return NextResponse.json({ ok: true, ...result });
}
