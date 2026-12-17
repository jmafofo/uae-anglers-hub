/**
 * Fish biting index: a 0–100 score for each hour of the next 7 days, built
 * from free inputs only (no AI), so it costs nothing per user.
 *
 *  - Tide movement (Open-Meteo marine sea level): moving water feeds fish.
 *    Scored in absolute terms: metres per hour against this spot's own
 *    spring-tide rate (from the last two weeks plus this week), so a neap
 *    week scores lower than a spring week and spots are comparable.
 *  - Solunar periods: moon overhead or underfoot (major), moonrise or moonset (minor).
 *  - Dawn and dusk.
 *  - Moon phase: strongest around new and full moon.
 *  - Pressure: only a real front counts (3 hPa or more over 24 hours, same
 *    hour). The 3-hour trend used before fired every day on the normal
 *    twice-daily tropical pressure cycle. Small weight; little evidence.
 * Wind and waves then cut the score, and flag hours that are not safe to fish.
 * If the sea forecast itself failed, no hour is called safe: sea state is
 * unknown (seaUnknown), which is different from a sheltered spot the wave
 * model does not reach (judged on wind).
 */

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const SYNODIC = 29.530588861;
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

export type Hour = {
  time: string;          // local ISO hour, e.g. 2026-12-10T06:00
  ms: number;            // UTC milliseconds
  seaLevel: number | null;
  wave: number | null;
  wind: number | null;   // km/h
  pressure: number | null;
  /** Pressure now minus pressure 24 hours earlier (hPa), when known. */
  pressure24?: number | null;
  /** True when the sea forecast could not be fetched for this hour. */
  seaUnknown?: boolean;
};
export type Reason = 'Tide running' | 'Moon overhead' | 'Moon underfoot' | 'Moonrise' | 'Moonset' | 'Dawn' | 'Dusk' | 'Falling pressure';
export type ScoredHour = { time: string; score: number; safe: boolean; seaUnknown: boolean; reasons: Reason[] };
export type Window = { start: string; end: string; score: number; reasons: Reason[] };
export type BiteDay = {
  date: string; score: number; label: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  moon: { phase: string; illumination: number };
  tides: { high: string[]; low: string[] };
  best: Window[]; unsafeHours: number;
  /** Hours whose sea state is unknown because the sea forecast failed. Not counted in unsafeHours. */
  seaUnknownHours: number;
  /** Copernicus Marine daily sea summary, when available. */
  sea?: { waveMax: number | null; currentMax: number | null; sst: number | null };
};

// ── Moon (low-precision ephemeris, about 1°: event times within ~10 minutes) ──
function moonRaDec(ms: number) {
  const d = ms / DAY_MS + 2440587.5 - 2451545;
  const L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
  const lon = L + RAD * 6.289 * Math.sin(M), lat = RAD * 5.128 * Math.sin(F), e = RAD * 23.4397;
  const ra = Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon));
  const dec = Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon));
  return { ra, dec };
}

/** Moon altitude in degrees and hour angle in radians (0 = overhead, π = underfoot). */
export function moonPosition(ms: number, latDeg: number, lonDeg: number) {
  const { ra, dec } = moonRaDec(ms);
  const d = ms / DAY_MS + 2440587.5 - 2451545;
  const H = RAD * (280.16 + 360.9856235 * d) + RAD * lonDeg - ra;
  const phi = RAD * latDeg;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
  return { alt, hourAngle: ((H % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) };
}

export function moonAge(ms: number) {
  return (((ms - KNOWN_NEW_MOON) / DAY_MS) % SYNODIC + SYNODIC) % SYNODIC;
}

export function moonPhaseName(ms: number) {
  const a = moonAge(ms);
  if (a < 1 || a >= SYNODIC - 1) return 'New moon';
  if (a < 6.4) return 'Waxing crescent';
  if (a < 8.4) return 'First quarter';
  if (a < 13.8) return 'Waxing gibbous';
  if (a < 15.8) return 'Full moon';
  if (a < 21.1) return 'Waning gibbous';
  if (a < 23.1) return 'Last quarter';
  return 'Waning crescent';
}

/** Moon events between from and to, found by scanning every 10 minutes. */
export function solunarEvents(from: number, to: number, lat: number, lon: number) {
  const step = 600_000;
  const events: { ms: number; kind: 'Moon overhead' | 'Moon underfoot' | 'Moonrise' | 'Moonset' }[] = [];
  let prev = moonPosition(from - step, lat, lon);
  for (let t = from; t <= to; t += step) {
    const cur = moonPosition(t, lat, lon);
    if (prev.alt < 0 && cur.alt >= 0) events.push({ ms: t, kind: 'Moonrise' });
    if (prev.alt >= 0 && cur.alt < 0) events.push({ ms: t, kind: 'Moonset' });
    // The hour angle wraps from 2π to 0 at transit and passes π at the lower transit.
    if (prev.hourAngle > cur.hourAngle) events.push({ ms: t, kind: 'Moon overhead' });
    if (prev.hourAngle < Math.PI && cur.hourAngle >= Math.PI) events.push({ ms: t, kind: 'Moon underfoot' });
    prev = cur;
  }
  return events;
}

// ── Scoring ─────────────────────────────────────────────────────────────────
const near = (ms: number, at: number, full: number, zero: number) => {
  const m = Math.abs(ms - at) / 60_000;
  return m <= full ? 1 : m >= zero ? 0 : 1 - (m - full) / (zero - full);
};

/** Tide rate (m/h) from hourly sea level, centred difference. */
export function tideRates(levels: (number | null)[]) {
  return levels.map((v, i) => {
    const a = levels[i - 1], b = levels[i + 1];
    return a != null && b != null ? Math.abs(b - a) / 2 : v == null ? null : 0;
  });
}

/** This spot's typical strong (spring) tide rate: the 95th percentile of hourly rates. */
export function springRate(levels: (number | null)[]) {
  const r = tideRates(levels).filter((x): x is number => x != null).sort((a, b) => a - b);
  if (r.length < 48) return null;
  return Math.max(0.02, r[Math.floor(0.95 * (r.length - 1))]);
}

export function scoreHours(hours: Hour[], sun: { rise: number; set: number }[], lat: number, lon: number, tideRef?: number | null): ScoredHour[] {
  if (!hours.length) return [];
  const events = solunarEvents(hours[0].ms - 3_600_000, hours[hours.length - 1].ms + 3_600_000, lat, lon);
  const rate = tideRates(hours.map(h => h.seaLevel));
  // Without a longer record, fall back to this week's strongest rate.
  const ref = tideRef ?? Math.max(0.01, ...rate.filter((r): r is number => r != null));

  return hours.map((h, i) => {
    const reasons: Reason[] = [];
    const tide = rate[i] == null ? 0.5 : Math.min(1, (rate[i] as number) / ref);
    if (tide >= 0.6) reasons.push('Tide running');

    let sol = 0;
    for (const e of events) {
      const major = e.kind === 'Moon overhead' || e.kind === 'Moon underfoot';
      const v = major ? near(h.ms, e.ms, 60, 120) : 0.7 * near(h.ms, e.ms, 30, 75);
      if (v > sol) sol = v;
      if (v >= 0.6 && !reasons.includes(e.kind)) reasons.push(e.kind);
    }

    let light = 0;
    for (const s of sun) {
      const dawn = near(h.ms, s.rise, 60, 150), dusk = near(h.ms, s.set, 60, 150);
      if (dawn >= 0.6 && !reasons.includes('Dawn')) reasons.push('Dawn');
      if (dusk >= 0.6 && !reasons.includes('Dusk')) reasons.push('Dusk');
      light = Math.max(light, dawn, dusk);
    }

    const phase = Math.abs(Math.cos((2 * Math.PI * moonAge(h.ms)) / SYNODIC));

    // Same hour yesterday, so the twice-daily tropical cycle cancels out.
    let pressure = 0.6;
    const p24 = h.pressure24 ?? (h.pressure != null && hours[i - 24]?.pressure != null ? h.pressure - (hours[i - 24].pressure as number) : null);
    if (p24 != null) {
      if (p24 <= -3) { pressure = 1; reasons.push('Falling pressure'); }
      else if (p24 >= 3) pressure = 0.3;
    }

    let score = 100 * (0.3 * tide + 0.25 * sol + 0.3 * light + 0.1 * phase + 0.05 * pressure);
    // No wind forecast means we cannot say the hour is safe. Waves may be
    // missing for sheltered spots the sea model does not reach; the hour is
    // then judged on wind alone, never assumed calm.
    // If the sea forecast failed, the waves are unknown, not calm: an exposed
    // spot can have swell with no local wind. Such hours are never safe.
    const wind = h.wind, wave = h.wave, seaUnknown = !!h.seaUnknown;
    const safe = !seaUnknown && wind != null && wind <= 35 && (wave == null || wave <= 2);
    if (!safe) score *= 0.4;
    else if (wind > 25 || (wave != null && wave > 1.2)) score *= 0.75;
    return { time: h.time, score: Math.round(Math.min(100, score)), safe, seaUnknown, reasons };
  });
}

export function label(score: number): BiteDay['label'] {
  return score >= 78 ? 'Excellent' : score >= 62 ? 'Good' : score >= 45 ? 'Fair' : 'Poor';
}

/** Turning points of the sea level: local high and low water times. */
function tideTurns(day: Hour[]) {
  const high: string[] = [], low: string[] = [];
  for (let i = 1; i < day.length - 1; i++) {
    const [a, b, c] = [day[i - 1].seaLevel, day[i].seaLevel, day[i + 1].seaLevel];
    if (a == null || b == null || c == null) continue;
    if (b > a && b >= c) high.push(day[i].time.slice(11, 16));
    if (b < a && b <= c) low.push(day[i].time.slice(11, 16));
  }
  return { high, low };
}

/** Best stretches of the day: consecutive safe hours close to the day's peak. */
function windows(scored: ScoredHour[]): Window[] {
  const top = Math.max(...scored.map(s => s.score));
  const cut = Math.max(45, top - 12);
  const out: Window[] = [];
  let run: ScoredHour[] = [];
  const flush = () => {
    if (run.length) {
      const reasons = [...new Set(run.flatMap(r => r.reasons))];
      const endHour = Number(run[run.length - 1].time.slice(11, 13)) + 1;
      out.push({ start: run[0].time.slice(11, 16), end: `${String(endHour).padStart(2, '0')}:00`, score: Math.max(...run.map(r => r.score)), reasons });
    }
    run = [];
  };
  for (const s of scored) { if (s.safe && s.score >= cut) run.push(s); else flush(); }
  flush();
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

export function buildDays(hours: Hour[], sun: { date: string; rise: number; set: number }[], lat: number, lon: number, tideRef?: number | null): BiteDay[] {
  const scored = scoreHours(hours, sun, lat, lon, tideRef);
  const dates = [...new Set(hours.map(h => h.time.slice(0, 10)))];
  return dates.map(date => {
    const idx = hours.map((h, i) => (h.time.startsWith(date) ? i : -1)).filter(i => i >= 0);
    const day = idx.map(i => scored[i]);
    const best4 = day.map(d => d.score).sort((a, b) => b - a).slice(0, 4);
    const score = Math.round(best4.reduce((a, b) => a + b, 0) / Math.max(1, best4.length));
    const noon = hours[idx[Math.min(12, idx.length - 1)]].ms;
    return {
      date, score, label: label(score),
      moon: { phase: moonPhaseName(noon), illumination: Math.round(50 * (1 - Math.cos((2 * Math.PI * moonAge(noon)) / SYNODIC))) },
      tides: tideTurns(idx.map(i => hours[i])),
      best: windows(day),
      unsafeHours: day.filter(d => !d.safe && !d.seaUnknown).length,
      seaUnknownHours: day.filter(d => d.seaUnknown).length,
    };
  });
}

// ── Data ─────────────────────────────────────────────────────────────────────
type SeaNowOut = { time: string; wave: number | null; swell: number | null; period: number | null; sst: number | null; current: number | null };
type Forecast = { days: BiteDay[]; source: string; seaUnknown: boolean; seaNow?: SeaNowOut | null };

/** 7-day forecast for a point, refreshed hourly. UAE time (UTC+4, no daylight saving). */
export async function biteForecast(lat: number, lon: number): Promise<Forecast> {
  const q = `latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&forecast_days=7&timezone=Asia%2FDubai`;
  const opts = { next: { revalidate: 3600 } } as RequestInit;
  // Yesterday's weather for the 24-hour pressure change; the last 14 days of
  // sea level so tides are scored against this spot's own spring rate.
  const [w, m] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${q}&past_days=1&hourly=pressure_msl,wind_speed_10m&daily=sunrise,sunset`, opts),
    fetch(`https://marine-api.open-meteo.com/v1/marine?${q}&past_days=14&hourly=sea_level_height_msl,wave_height`, opts).catch(() => null),
  ]);
  if (!w.ok) throw new Error(`weather ${w.status}`);
  const wx = await w.json();
  const sea = m?.ok ? await m.json().catch(() => null) : null;
  // Waves: Copernicus Marine first (free, 1/12°, written 4x a day by the
  // sea-data job), Open-Meteo marine as the fallback.
  const { copernicusSea } = await import('./sea-data');
  const cmems = await copernicusSea(lat, lon);
  const seaFailed = !sea?.hourly?.time?.length && !cmems;
  const toMs = (local: string) => Date.parse(`${local}:00+04:00`);
  const seaAt = new Map<string, { s: number | null; v: number | null }>();
  sea?.hourly?.time?.forEach((t: string, i: number) => seaAt.set(t, { s: sea.hourly.sea_level_height_msl?.[i] ?? null, v: sea.hourly.wave_height?.[i] ?? null }));
  const pressureAt = new Map<string, number | null>();
  wx.hourly.time.forEach((t: string, i: number) => pressureAt.set(t, wx.hourly.pressure_msl?.[i] ?? null));
  const today = wx.daily.time[1] ?? wx.daily.time[0]; // daily[0] is yesterday (past_days=1)
  const hours: Hour[] = [];
  wx.hourly.time.forEach((t: string, i: number) => {
    if (t.slice(0, 10) < today) return;
    const p = wx.hourly.pressure_msl?.[i] ?? null;
    const prev = pressureAt.get(new Date(toMs(t) - 86_400_000 + 4 * 3_600_000).toISOString().slice(0, 16));
    hours.push({
      time: t, ms: toMs(t),
      seaLevel: seaAt.get(t)?.s ?? null, wave: cmems?.hours.get(t)?.wave ?? seaAt.get(t)?.v ?? null,
      wind: wx.hourly.wind_speed_10m?.[i] ?? null, pressure: p,
      pressure24: p != null && prev != null ? p - prev : null,
      seaUnknown: seaFailed,
    });
  });
  const tideRef = springRate(sea?.hourly?.sea_level_height_msl ?? []);
  const sun = wx.daily.time.map((d: string, i: number) => ({ date: d, rise: toMs(wx.daily.sunrise[i]), set: toMs(wx.daily.sunset[i]) })).filter((x: { date: string }) => x.date >= today);
  const days = buildDays(hours, sun, lat, lon, tideRef);
  if (!cmems) return { days, seaUnknown: seaFailed, source: 'Open-Meteo weather and marine forecasts; moon calculated' };
  const { seaSummary } = await import('./sea-data');
  const nowKey = new Date(Date.now() + 4 * 3_600_000).toISOString().slice(0, 16);
  const summary = seaSummary(cmems.hours, nowKey);
  for (const d of days) if (summary.days[d.date]) d.sea = summary.days[d.date];
  return { days, seaUnknown: seaFailed, seaNow: summary.now, source: 'Open-Meteo weather and tides; waves, water temperature and currents: E.U. Copernicus Marine Service; moon calculated' };
}
