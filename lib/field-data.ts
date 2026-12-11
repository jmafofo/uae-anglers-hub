/**
 * Field data from Ocean Sentinel: where catches are made, which spot they
 * belong to, when a cluster of catches looks like a new spot, and whether an
 * identified fish is missing from our species list or is non-native.
 * Pure functions only, so they can be tested without a database.
 */
import { kmBetween, normalizeSpeciesName } from './discovery';
import type { FishSpecies } from './species';

export type Point = { latitude: number; longitude: number };
export type NamedPlace = Point & { slug: string; name: string };

/** A catch belongs to a known spot when it is within this distance of it. */
export const SPOT_RADIUS_KM = 2;
/** Catches this close together may be one unknown spot. */
export const CLUSTER_RADIUS_KM = 0.5;
export const CLUSTER_MIN_CATCHES = 3;
export const CLUSTER_MIN_ANGLERS = 2;
export const CLUSTER_DAYS = 90;
/** Only fairly sure identifications become species reports. */
export const REPORT_MIN_CONFIDENCE = 0.6;
/** The same angler reporting the same fish again within this time is one report. */
export const REPORT_DEDUPE_MS = 24 * 3600 * 1000;

export const inUae = (p: Partial<Point>): p is Point =>
  typeof p.latitude === 'number' && typeof p.longitude === 'number'
  && p.latitude >= 22 && p.latitude <= 26.6 && p.longitude >= 51 && p.longitude <= 56.9;

/** The closest place within `maxKm`, or null. */
export function nearestPlace<T extends NamedPlace>(p: Point, places: T[], maxKm = SPOT_RADIUS_KM): (T & { km: number }) | null {
  let best: (T & { km: number }) | null = null;
  for (const place of places) {
    const km = kmBetween(p, place);
    if (km <= maxKm && (!best || km < best.km)) best = { ...place, km };
  }
  return best;
}

export type GeoCatch = Point & { user_id: string; caught_at: string };

/**
 * True when there are enough recent catches by enough different anglers close
 * to `p` to suggest a fishing spot we do not know yet. `catches` should include
 * the new catch itself.
 */
export function looksLikeNewSpot(p: Point, catches: GeoCatch[], now: number, opts = { radiusKm: CLUSTER_RADIUS_KM, minCatches: CLUSTER_MIN_CATCHES, minAnglers: CLUSTER_MIN_ANGLERS, days: CLUSTER_DAYS }): boolean {
  const since = now - opts.days * 86400000;
  const near = catches.filter(c => Date.parse(c.caught_at) >= since && kmBetween(p, c) <= opts.radiusKm);
  return near.length >= opts.minCatches && new Set(near.map(c => c.user_id)).size >= opts.minAnglers;
}

/** The centre of the catches near `p`, rounded to about 100 m so no single catch is given away. */
export function clusterCentre(p: Point, catches: Point[], radiusKm = CLUSTER_RADIUS_KM): Point {
  const near = catches.filter(c => kmBetween(p, c) <= radiusKm);
  const list = near.length ? near : [p];
  const avg = (k: keyof Point) => list.reduce((s, c) => s + c[k], 0) / list.length;
  return { latitude: Math.round(avg('latitude') * 1000) / 1000, longitude: Math.round(avg('longitude') * 1000) / 1000 };
}

export type KnownTaxon = { name: string; scientificName: string; localName?: string; aliases?: string[] };

/** The listed species this identification refers to, matched by scientific name first, then by any of its names. */
export function findKnownSpecies<T extends KnownTaxon>(list: T[], name: string | null | undefined, scientificName: string | null | undefined): T | undefined {
  const sci = normalizeSpeciesName(scientificName ?? '');
  if (sci) {
    const bySci = list.find(s => normalizeSpeciesName(s.scientificName) === sci);
    if (bySci) return bySci;
  }
  const n = normalizeSpeciesName(name ?? '');
  if (!n) return undefined;
  return list.find(s => [s.name, s.localName ?? '', ...(s.aliases ?? [])].some(x => x && normalizeSpeciesName(x) === n));
}

export type UaeStatus = 'native' | 'introduced' | 'not_expected' | 'unknown';
export const UAE_STATUSES: UaeStatus[] = ['native', 'introduced', 'not_expected', 'unknown'];
export type DiscoveryKind = 'new_to_database' | 'possible_invasive';

/**
 * What to report, if anything:
 * - a fish missing from our list → new_to_database, or possible_invasive when it is not native here;
 * - a listed fish the AI says is introduced or not expected here → possible_invasive.
 */
export function discoveryKind(inDatabase: boolean, status: UaeStatus, confidence: number): DiscoveryKind | null {
  if (!(confidence >= REPORT_MIN_CONFIDENCE)) return null;
  const nonNative = status === 'introduced' || status === 'not_expected';
  if (!inDatabase) return nonNative ? 'possible_invasive' : 'new_to_database';
  // Fish in our curated list are UAE fish: only a clear "introduced" (e.g.
  // tilapia) flags them, so an AI slip never calls a hammour invasive.
  return status === 'introduced' ? 'possible_invasive' : null;
}

/** True when this angler already reported this fish within the dedupe window. */
export function alreadyReported(reports: { scientific_name: string; created_at: string }[], scientificName: string, now: number, windowMs = REPORT_DEDUPE_MS): boolean {
  const sci = normalizeSpeciesName(scientificName);
  return reports.some(r => normalizeSpeciesName(r.scientific_name) === sci && now - Date.parse(r.created_at) < windowMs);
}

export function speciesSlug(name: string): string {
  return name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'species';
}

export type DiscoveredRow = { slug: string; name: string; scientific_name: string; family: string | null; status: 'native' | 'introduced' | 'invasive'; description: string | null; photo_url: string | null; first_seen_at: string; emirate: string | null };

export type DiscoveredSpecies = FishSpecies & { discovered: true; status: DiscoveredRow['status']; photoUrl: string | null; firstSeenAt: string };

/** A species confirmed from anglers' reports, in the shape the species guide and the app already use. */
export function discoveredToFishSpecies(r: DiscoveredRow): DiscoveredSpecies {
  return {
    id: `discovered-${r.slug}`, slug: r.slug, name: r.name, localName: '', scientificName: r.scientific_name, family: r.family ?? '',
    habitat: '', habitatCategory: 'Other', depth: '', diet: '', maxSizeCm: null, maxWeightKg: null,
    conservationStatus: 'Not verified', edibility: 'Not verified', dangerLevel: 'none', regions: r.emirate ? [r.emirate] : [], coast: 'Both',
    description: r.description ?? '', funFacts: [], aliases: [],
    discovered: true, status: r.status, photoUrl: r.photo_url, firstSeenAt: r.first_seen_at,
  };
}

/** A fish the AI identified that is in no list yet: enough for the app to show and log it. */
export function provisionalSpecies(name: string, scientificName: string, family: string | null): FishSpecies & { provisional: true } {
  const slug = speciesSlug(name);
  return {
    id: `provisional-${slug}`, slug, name, localName: '', scientificName, family: family ?? '',
    habitat: '', habitatCategory: 'Other', depth: '', diet: '', maxSizeCm: null, maxWeightKg: null,
    conservationStatus: 'Not verified', edibility: 'Not verified', dangerLevel: 'none', regions: [], coast: 'Both',
    description: '', funFacts: [], aliases: [], provisional: true,
  };
}
