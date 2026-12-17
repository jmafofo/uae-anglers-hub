/**
 * Copernicus Marine sea forecast for a point, from the tables the GitHub
 * Actions job (scripts/sea/sea_data.py) fills 4 times a day. Returns null
 * when there is no spot within ~13 km, the data is stale, or anything fails:
 * callers then fall back to Open-Meteo.
 */
import { getSupabaseAdmin } from './supabase-admin';

export type SeaHour = { wave: number | null; swell: number | null; period: number | null; sst: number | null; current: number | null };
export type SeaForecast = { spot: string; issuedAt: string; hours: Map<string, SeaHour> };

const MAX_DEG = 0.12, STALE_MS = 18 * 3_600_000;
const localKey = (utc: string) => new Date(Date.parse(utc) + 4 * 3_600_000).toISOString().slice(0, 16);

export async function copernicusSea(lat: number, lon: number): Promise<SeaForecast | null> {
  try {
    const db = getSupabaseAdmin();
    const { data: pts } = await db.from('sea_points').select('spot,latitude,longitude,issued_at')
      .gte('latitude', lat - MAX_DEG).lte('latitude', lat + MAX_DEG)
      .gte('longitude', lon - MAX_DEG * 1.2).lte('longitude', lon + MAX_DEG * 1.2).limit(50);
    const k = Math.cos((lat * Math.PI) / 180);
    const best = (pts ?? []).map(p => ({ ...p, d: Math.hypot(p.latitude - lat, (p.longitude - lon) * k) }))
      .filter(p => p.d <= MAX_DEG).sort((a, b) => a.d - b.d)[0];
    if (!best || Date.now() - Date.parse(best.issued_at) > STALE_MS) return null;
    const { data: rows } = await db.from('sea_fc').select('valid_time,wave_m,swell_m,wave_period_s,sst_c,current_kn')
      .eq('spot', best.spot).order('valid_time').limit(400);
    if (!rows?.length) return null;
    const hours = new Map<string, SeaHour>();
    for (const r of rows) hours.set(localKey(r.valid_time), { wave: r.wave_m, swell: r.swell_m, period: r.wave_period_s, sst: r.sst_c, current: r.current_kn });
    return { spot: best.spot, issuedAt: best.issued_at, hours };
  } catch {
    return null;
  }
}
