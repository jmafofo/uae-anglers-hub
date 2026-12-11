/**
 * Spots that anglers add, and how to reach any spot. Pure functions only, so
 * pages, the app's API and tests can all use them.
 */
import { generateSpotDescription, type FishingSpot, type SpotAccessPoint } from './spots';
import { TRANSLATED_LOCALES, type TranslatedLocale, type Point } from './field-data';
import { kmBetween } from './discovery';

/** A new spot closer than this to a known one is probably the same place. */
export const DUPLICATE_KM = 0.3;

export type SpotText = { description?: string; access?: string; bestTime?: string };
export type SpotTranslations = Partial<Record<TranslatedLocale, SpotText>>;

const GULF_WRONG = /persian gulf|персидск|波斯湾|خلیج فارس|خليج فارس|الخليج الفارسي|خلیج عربی/i;

/**
 * Keeps only well-formed translations of an angler's spot text: a known
 * language, strings of sensible length, and no "Persian Gulf" wording.
 * Accepts the stored object or the model's JSON text.
 */
export function parseSpotTranslations(raw: unknown): SpotTranslations {
  let v: unknown = raw;
  if (typeof v === 'string') {
    const text = v.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { v = JSON.parse(text); } catch { return {}; }
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out: SpotTranslations = {};
  for (const code of TRANSLATED_LOCALES) {
    const e = (v as Record<string, unknown>)[code];
    if (!e || typeof e !== 'object') continue;
    const entry: SpotText = {};
    for (const k of ['description', 'access', 'bestTime'] as const) {
      const s = (e as Record<string, unknown>)[k];
      if (typeof s !== 'string') continue;
      const t = s.trim();
      if (t.length < 2 || t.length > 2000 || GULF_WRONG.test(t)) continue;
      entry[k] = t;
    }
    if (Object.keys(entry).length) out[code] = entry;
  }
  return out;
}

export type SpotRow = {
  slug: string; name: string; emirate: string | null; center_lat: number | string; center_lon: number | string;
  access_type: string | null; default_species: string[] | null; default_access: string | null; best_time: string | null;
  facilities: string[] | null; description: string | null; photo_url: string | null; translations?: unknown; created_at?: string;
};

/** A spot from the database, shaped like the guide's own spots. */
export function rowToSpot(r: SpotRow): FishingSpot {
  const spot: FishingSpot = {
    id: `c-${r.slug}`,
    name: r.name,
    slug: r.slug,
    latitude: Number(r.center_lat),
    longitude: Number(r.center_lon),
    emirate: r.emirate || 'UAE',
    accessType: r.access_type || 'Shore',
    species: (r.default_species ?? []).filter(Boolean),
    access: r.default_access || '',
    bestTime: r.best_time || '',
    facilities: (r.facilities ?? []).filter(Boolean),
    community: true,
    photoUrl: r.photo_url && /^https:\/\//.test(r.photo_url) ? r.photo_url : null,
    translations: parseSpotTranslations(r.translations),
  };
  spot.description = r.description?.trim() || generateSpotDescription(spot);
  return spot;
}

/** Links that start turn-by-turn directions in each maps app. */
export function directionsLinks(p: Point) {
  const q = `${p.latitude},${p.longitude}`;
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    apple: `https://maps.apple.com/?daddr=${q}`,
    waze: `https://waze.com/ul?ll=${q}&navigate=yes`,
  };
}

/** Metres from the parking or launch point to the spot, rounded for reading. */
export function walkMetres(spot: Point, from: SpotAccessPoint): number {
  const m = kmBetween(spot, from) * 1000;
  return m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50;
}

/** True for spots reached by boat rather than on foot. */
export function isBoatSpot(accessType: string): boolean {
  return /deep sea|offshore|boat only|charter|island|^boat$/i.test(accessType.trim()) && !/\bshore\b/i.test(accessType);
}
