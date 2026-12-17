import type { BiteDay } from '@/lib/bite-index';

// 74 since 2026-12-17: the bite index re-weighting (light up, pressure down)
// lifted scores about 5 points; this keeps the number of alerts about the same.
export const ALERT_SCORE = 74;

export type Follow = { id: string; user_id: string; spot_key: string; name: string; latitude: number; longitude: number; last_sent_for: string | null };
export type Alert = { userId: string; followId: string; date: string; title: string; body: string; spotKey: string };

/** Round a position so nearby spots share one forecast request. */
export const forecastKey = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

/**
 * One alert per angler: their best followed spot for `date`, if it scores at
 * least ALERT_SCORE with a safe window and they have not had an alert for that date.
 */
export type RecentCatch = { species: string; latitude: number; longitude: number };
export const NEARBY_KM = 10;

function km(aLat: number, aLon: number, bLat: number, bLon: number) {
  const r = Math.PI / 180, x = (bLon - aLon) * r * Math.cos(((aLat + bLat) / 2) * r), y = (bLat - aLat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

/** The species caught most often within NEARBY_KM of a spot, most frequent first. */
export function caughtNearby(catches: RecentCatch[], lat: number, lon: number, max = 3): string[] {
  const n = new Map<string, number>();
  for (const c of catches) {
    const name = c.species?.trim();
    if (!name || name === 'Unknown' || km(lat, lon, c.latitude, c.longitude) > NEARBY_KM) continue;
    n.set(name, (n.get(name) ?? 0) + 1);
  }
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([s]) => s);
}

export function pickAlerts(follows: Follow[], forecasts: Map<string, BiteDay[]>, date: string, recent: RecentCatch[] = []): Alert[] {
  const best = new Map<string, { f: Follow; d: BiteDay }>();
  const alreadySent = new Set(follows.filter(f => f.last_sent_for === date).map(f => f.user_id));
  for (const f of follows) {
    if (alreadySent.has(f.user_id)) continue;
    const d = forecasts.get(forecastKey(f.latitude, f.longitude))?.find(x => x.date === date);
    if (!d || d.score < ALERT_SCORE || !d.best.length) continue;
    const cur = best.get(f.user_id);
    if (!cur || d.score > cur.d.score) best.set(f.user_id, { f, d });
  }
  return [...best.values()].map(({ f, d }) => {
    const w = d.best[0];
    const why = w.reasons.slice(0, 2).join(' and ').toLowerCase();
    const nearby = caughtNearby(recent, f.latitude, f.longitude);
    return {
      userId: f.user_id, followId: f.id, date, spotKey: f.spot_key,
      title: `Go fishing tomorrow: ${f.name}`,
      body: `Biting index ${d.score} (${d.label}). Best ${w.start}–${w.end}${why ? `, ${why}` : ''}.${nearby.length ? ` Caught nearby this week: ${nearby.join(', ')}.` : ''}`,
    };
  });
}
