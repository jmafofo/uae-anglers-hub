/**
 * Forecast verification: compare forecasts with what the coastal airports
 * actually reported (METAR from aviationweather.gov, free, 100 requests/min).
 * See supabase/migrations/20261217180000_weather_verify.sql.
 */

export const STATIONS: { id: string; lat: number; lon: number }[] = [
  { id: 'OMAA', lat: 24.433, lon: 54.651 }, // Abu Dhabi International
  { id: 'OMAD', lat: 24.428, lon: 54.458 }, // Abu Dhabi Al Bateen
  { id: 'OMDB', lat: 25.254, lon: 55.366 }, // Dubai International
  { id: 'OMDW', lat: 24.897, lon: 55.161 }, // Dubai Al Maktoum
  { id: 'OMSJ', lat: 25.329, lon: 55.517 }, // Sharjah
  { id: 'OMRK', lat: 25.613, lon: 55.939 }, // Ras Al Khaimah
  { id: 'OMFJ', lat: 25.112, lon: 56.324 }, // Fujairah
];

export const MODELS = ['best_match', 'ecmwf_ifs025', 'ecmwf_aifs025_single', 'gfs_seamless'] as const;

/** Leads kept: every hour to 72 h, then every 3 hours to 7 days. */
export const keepLead = (h: number) => h >= 1 && h <= 168 && (h <= 72 || h % 3 === 0);

export type ObsRow = { station: string; obs_time: string; wind_dir: number | null; wind_kt: number | null; gust_kt: number | null; temp_c: number | null; dewpoint_c: number | null; pressure_hpa: number | null; visibility: string | null; raw: string | null };
export type FcRow = { station: string; model: string; issued_at: string; valid_time: string; lead_h: number; wind_kt: number | null; gust_kt: number | null; temp_c: number | null; dewpoint_c: number | null; pressure_hpa: number | null };

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** METAR JSON → rows. Keeps the routine on-the-hour reports, one per station and hour. */
export function parseMetars(list: unknown): ObsRow[] {
  if (!Array.isArray(list)) return [];
  const out = new Map<string, ObsRow>();
  for (const m of list as Record<string, unknown>[]) {
    const station = typeof m.icaoId === 'string' ? m.icaoId : null;
    const t = typeof m.reportTime === 'string' ? new Date(m.reportTime) : typeof m.obsTime === 'number' ? new Date(m.obsTime * 1000) : null;
    if (!station || !t || Number.isNaN(t.getTime()) || !STATIONS.some(s => s.id === station)) continue;
    if (t.getUTCMinutes() !== 0) continue;
    const key = `${station} ${t.toISOString()}`;
    if (out.has(key)) continue;
    out.set(key, {
      station, obs_time: t.toISOString(),
      wind_dir: num(m.wdir), wind_kt: num(m.wspd), gust_kt: num(m.wgst),
      temp_c: num(m.temp), dewpoint_c: num(m.dewp), pressure_hpa: num(m.altim),
      visibility: m.visib == null ? null : String(m.visib), raw: typeof m.rawOb === 'string' ? m.rawOb : null,
    });
  }
  return [...out.values()];
}

/** Open-Meteo multi-location, multi-model response → forecast rows for the kept leads. */
export function parseForecasts(body: unknown, issuedAt: Date): FcRow[] {
  const list = Array.isArray(body) ? body : [body];
  const rows: FcRow[] = [];
  list.forEach((loc: { hourly?: Record<string, (number | null)[] | string[]> }, i) => {
    const station = STATIONS[i]?.id, h = loc?.hourly;
    if (!station || !h?.time) return;
    (h.time as string[]).forEach((t, k) => {
      const valid = new Date(`${t}:00Z`);
      const lead = Math.round((valid.getTime() - issuedAt.getTime()) / 3_600_000);
      if (!keepLead(lead)) return;
      for (const model of MODELS) {
        const v = (name: string) => num((h[`${name}_${model}`] as (number | null)[] | undefined)?.[k]);
        const row: FcRow = { station, model, issued_at: issuedAt.toISOString(), valid_time: valid.toISOString(), lead_h: lead,
          wind_kt: v('wind_speed_10m'), gust_kt: v('wind_gusts_10m'), temp_c: v('temperature_2m'), dewpoint_c: v('dew_point_2m'), pressure_hpa: v('pressure_msl') };
        if (row.wind_kt != null || row.temp_c != null) rows.push(row);
      }
    });
  });
  return rows;
}

export const metarUrl = () => `https://aviationweather.gov/api/data/metar?ids=${STATIONS.map(s => s.id).join(',')}&format=json&hours=3`;
export const forecastUrl = () =>
  `https://api.open-meteo.com/v1/forecast?latitude=${STATIONS.map(s => s.lat).join(',')}&longitude=${STATIONS.map(s => s.lon).join(',')}` +
  `&hourly=wind_speed_10m,wind_gusts_10m,temperature_2m,dew_point_2m,pressure_msl&models=${MODELS.join(',')}&wind_speed_unit=kn&timezone=GMT&forecast_days=8`;
