/**
 * GET /api/species
 *
 * Returns the full UAE species catalogue. The mobile app calls this once
 * on first launch and caches it locally for fully offline operation.
 *
 * Query params:
 *   slug?    string  — return a single species by slug
 *   search?  string  — filter by name / scientific name / local name (case-insensitive)
 *   habitat? string  — filter by habitatCategory (Reef | Pelagic | Demersal | Coastal | Open Ocean)
 *   coast?   string  — 'Persian Gulf' | 'Gulf of Oman' | 'Both'
 *
 * No auth required — public endpoint.
 *
 * Response:
 *   { species: FishSpecies[], total: number, version: string }
 *   or { species: FishSpecies } for single slug lookup
 */

import { NextRequest, NextResponse } from 'next/server';
import { fishSpecies, type FishSpecies } from '@/lib/species';
import { loadDiscoveredBySlug, loadDiscoveredSpecies } from '@/lib/field-data-db';

// Cache-control: species list changes rarely — cache for 24h on CDN
const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=3600',
};

// Increment this when species data changes to bust mobile caches
const SPECIES_VERSION = '2026-12-field-data-v3';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug    = searchParams.get('slug');
  const search  = searchParams.get('search')?.toLowerCase().trim();
  const habitat = searchParams.get('habitat')?.toLowerCase();
  const coast   = searchParams.get('coast');

  // ── Single species by slug ────────────────────────────────────
  if (slug) {
    const species = fishSpecies.find((s) => s.slug === slug) ?? await loadDiscoveredBySlug(slug);
    if (!species) {
      return NextResponse.json({ error: 'Species not found' }, { status: 404 });
    }
    return NextResponse.json({ species }, { headers: CACHE_HEADERS });
  }

  // ── Filtered list ─────────────────────────────────────────────
  // Species confirmed from anglers' reports come after the catalogue, marked discovered: true.
  const discovered = await loadDiscoveredSpecies();
  let results: FishSpecies[] = [...fishSpecies, ...discovered.filter(d => !fishSpecies.some(s => s.scientificName.toLowerCase() === d.scientificName.toLowerCase()))];

  if (search) {
    results = results.filter(
      (s) =>
        s.name.toLowerCase().includes(search) ||
        s.scientificName.toLowerCase().includes(search) ||
        s.localName.toLowerCase().includes(search) ||
        s.family.toLowerCase().includes(search) ||
        // Discovered species also match their translated names.
        Object.values((s as { translations?: Record<string, { name: string }> }).translations ?? {}).some(x => x.name.toLowerCase().includes(search)),
    );
  }

  if (habitat) {
    results = results.filter(
      (s) => s.habitatCategory.toLowerCase() === habitat,
    );
  }

  if (coast) {
    results = results.filter(
      (s) => s.coast === coast || s.coast === 'Both',
    );
  }

  return NextResponse.json(
    { species: results, total: results.length, version: SPECIES_VERSION },
    { headers: CACHE_HEADERS },
  );
}
