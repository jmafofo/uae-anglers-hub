import type { FishingSpot } from './spots';
import type { FishSpecies } from './species';

export function filterSpots(spots: FishingSpot[], filters: { q?: string; emirate?: string; access?: string }) {
  const words = (filters.q ?? '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return spots.filter(spot => {
    const haystack = [spot.name, spot.emirate, spot.accessType, ...spot.species].join(' ').toLocaleLowerCase();
    return (!filters.emirate || spot.emirate === filters.emirate)
      && (!filters.access || spot.accessType.toLowerCase().includes(filters.access.toLowerCase()))
      && words.every(word => haystack.includes(word));
  });
}

export function normalizeSpeciesName(value: string) {
  return value.normalize('NFKD').toLocaleLowerCase()
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[’'‘]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function matchesSpecies(species: FishSpecies, query: string) {
  const haystack = normalizeSpeciesName([species.name, species.localName, species.scientificName, species.family, species.habitat, ...(species.aliases ?? [])].join(' '));
  return normalizeSpeciesName(query).split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
}

/** Never guess a taxon from an ambiguous family name such as “trevally”. */
export function resolveSpeciesName(species: FishSpecies[], query: string): FishSpecies | undefined {
  const normalized = normalizeSpeciesName(query);
  if (!normalized) return undefined;
  const matches = species.filter(s => [s.name, s.localName, s.scientificName, ...(s.aliases ?? [])]
    .some(name => normalizeSpeciesName(name) === normalized));
  return matches.length === 1 ? matches[0] : undefined;
}

type Point = { latitude: number; longitude: number };
export function kmBetween(a: Point, b: Point): number {
  const rad = Math.PI / 180, dLat = (b.latitude - a.latitude) * rad, dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Keeps the first row for each key; seed scripts that ran more than once left copies behind. */
export function uniqueBy<T>(rows: T[], key: (row: T) => string): T[] {
  const seen = new Set<string>();
  return rows.filter(row => { const k = key(row); if (seen.has(k)) return false; seen.add(k); return true; });
}
