import { NextRequest, NextResponse } from 'next/server';
import { isCronRequest } from '@/lib/cron-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { biteForecast, type BiteDay } from '@/lib/bite-index';
import { forecastKey, pickAlerts, type Follow, type RecentCatch } from '@/lib/go-fishing';
import { sendPushNotifications } from '@/lib/push';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Daily at 18:00 UAE: push "go fishing tomorrow" for each angler's best followed spot. */
export async function GET(req: NextRequest) {
  if (!isCronRequest(req.headers.get('authorization'), process.env.CRON_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (process.env.GO_FISHING_ALERTS_ENABLED === 'false') return NextResponse.json({ ok: true, off: true });
  const db = getSupabaseAdmin();
  const { data, error } = await db.from('spot_alerts').select('id,user_id,spot_key,name,latitude,longitude,last_sent_for').limit(5000);
  if (error) { console.error('[go-fishing]', error.message); return NextResponse.json({ ok: false }, { status: 503 }); }
  const follows = (data ?? []) as Follow[];
  const tomorrow = new Date(Date.now() + 4 * 3_600_000 + 86_400_000).toISOString().slice(0, 10);

  const forecasts = new Map<string, BiteDay[]>();
  for (const f of follows) {
    const k = forecastKey(f.latitude, f.longitude);
    if (forecasts.has(k)) continue;
    try { forecasts.set(k, (await biteForecast(f.latitude, f.longitude)).days); } catch { forecasts.set(k, []); }
  }

  // Public, identified catches with a position from the last 7 days, to say what is biting near each spot.
  const { data: recentRows } = await db.from('catches').select('species,latitude,longitude')
    .eq('is_public', true).not('latitude', 'is', null).not('longitude', 'is', null)
    .gte('caught_at', new Date(Date.now() - 7 * 86_400_000).toISOString()).limit(2000);
  const recent = (recentRows ?? []) as RecentCatch[];

  const alerts = pickAlerts(follows, forecasts, tomorrow, recent);
  let sent = 0;
  for (const a of alerts) {
    const { data: tokens } = await db.from('push_tokens').select('expo_push_token').eq('user_id', a.userId);
    const list = (tokens ?? []).map(t => t.expo_push_token as string);
    if (list.length) {
      await sendPushNotifications(list, a.title, a.body, { type: 'go_fishing', spot: a.spotKey, link: `/spots/${a.spotKey}` });
      sent++;
    }
    await db.from('spot_alerts').update({ last_sent_for: a.date }).eq('id', a.followId);
  }
  return NextResponse.json({ ok: true, follows: follows.length, forecasts: forecasts.size, alerts: alerts.length, sent });
}
