import type { BiteDay } from '@/lib/bite-index';

export const ALERT_SCORE = 70;

export type Follow = { id: string; user_id: string; spot_key: string; name: string; latitude: number; longitude: number; last_sent_for: string | null };
export type Alert = { userId: string; followId: string; date: string; title: string; body: string; spotKey: string };

/** Round a position so nearby spots share one forecast request. */
export const forecastKey = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

/**
 * One alert per angler: their best followed spot for `date`, if it scores at
 * least ALERT_SCORE with a safe window and they have not had an alert for that date.
 */
export function pickAlerts(follows: Follow[], forecasts: Map<string, BiteDay[]>, date: string): Alert[] {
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
    return {
      userId: f.user_id, followId: f.id, date, spotKey: f.spot_key,
      title: `Go fishing tomorrow: ${f.name}`,
      body: `Biting index ${d.score} (${d.label}). Best ${w.start}–${w.end}${why ? `, ${why}` : ''}.`,
    };
  });
}
