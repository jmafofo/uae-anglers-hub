import type { Place } from './weekly-update';

const PLACES = [
  { name: 'Abu Dhabi', coast: 'gulf', lat: 24.55, lon: 54.3 },
  { name: 'Dubai', coast: 'gulf', lat: 25.15, lon: 55.1 },
  { name: 'Ras Al Khaimah', coast: 'gulf', lat: 25.85, lon: 55.9 },
  { name: 'Fujairah', coast: 'oman', lat: 25.15, lon: 56.4 },
] as const;

async function json(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store' });
  if (!r.ok) throw new Error(`Forecast ${r.status}`);
  return r.json();
}
/** Throws if any place is incomplete: half a forecast is worse than none. */
export async function fetchPlaces(): Promise<Place[]> {
  const key = process.env.OPEN_METEO_API_KEY; // commercial plan; the free service has no key
  const host = (h: string) => `https://${key ? 'customer-' : ''}${h}.open-meteo.com/v1`;
  const tail = `&timezone=Asia%2FDubai&forecast_days=10${key ? `&apikey=${encodeURIComponent(key)}` : ''}`;
  return Promise.all(PLACES.map(async p => {
    const at = `latitude=${p.lat}&longitude=${p.lon}`;
    const [w, m] = await Promise.all([
      json(`${host('api')}/forecast?${at}&daily=wind_speed_10m_max,wind_gusts_10m_max&hourly=pressure_msl${tail}`),
      json(`${host('marine-api')}/marine?${at}&daily=wave_height_max${tail}`),
    ]);
    // The marine forecast can run shorter than the weather one: keep days both cover.
    const days = (w.daily.time as string[]).flatMap((date, i) => {
      const h = (w.hourly.pressure_msl as (number | null)[]).slice(i * 24, i * 24 + 24).filter((x): x is number => x !== null);
      const j = (m.daily.time as string[]).indexOf(date);
      const wind = w.daily.wind_speed_10m_max[i], gust = w.daily.wind_gusts_10m_max[i], wave = j < 0 ? null : m.daily.wave_height_max[j];
      return [wind, gust, wave].every(Number.isFinite) && h.length ? [{ date, wind, gust, wave, pressure: h.reduce((a, b) => a + b, 0) / h.length }] : [];
    });
    if (days.length < 7) throw new Error(`Forecast incomplete for ${p.name}`);
    return { name: p.name, coast: p.coast, days };
  }));
}

const LISTING = 'https://www.mediaoffice.abudhabi/en/environment/';
/** Fishing-related releases on the Abu Dhabi Media Office environment page, where EAD announces decisions. */
export function fishingReleases(html: string): string[] {
  const links = [...html.matchAll(/href="(\/en\/environment\/[^"?#]+)"/g)].map(m => m[1]);
  return [...new Set(links)].filter(l => /fish|angl|marine|badah|hammour|grouper/i.test(l)).map(l => new URL(l, LISTING).href);
}
export async function fetchReleases() {
  const r = await fetch(LISTING, { signal: AbortSignal.timeout(15000), cache: 'no-store' });
  if (!r.ok) throw new Error(`Releases ${r.status}`);
  const html = await r.text();
  // An empty list means the page changed, not that there is no news.
  if (!/href="\/en\/environment\/[^"]+"/.test(html)) throw new Error('Releases page layout changed');
  return fishingReleases(html);
}
