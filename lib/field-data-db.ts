import { getSupabaseAdmin } from './supabase-admin';
import { fishingSpots } from './spots';
import { kmBetween } from './discovery';
import {
  alreadyReported, clusterCentre, discoveredToFishSpecies, inUae, looksLikeNewSpot, nearestPlace,
  CLUSTER_DAYS, CLUSTER_RADIUS_KM, SPOT_RADIUS_KM,
  type DiscoveredRow, type DiscoveredSpecies, type DiscoveryKind, type GeoCatch, type NamedPlace, type Point,
} from './field-data';

const DISCOVERED_COLS = 'slug,name,scientific_name,family,status,description,photo_url,first_seen_at,emirate,translations';

/** Species confirmed from anglers' reports. Never throws: an empty list just means none yet or the table is not there. */
export async function loadDiscoveredSpecies(): Promise<DiscoveredSpecies[]> {
  try {
    const { data, error } = await getSupabaseAdmin().from('discovered_species').select(DISCOVERED_COLS).order('first_seen_at', { ascending: false }).limit(500);
    if (error) return [];
    return (data as DiscoveredRow[]).map(discoveredToFishSpecies);
  } catch { return []; }
}

export async function loadDiscoveredBySlug(slug: string): Promise<DiscoveredSpecies | null> {
  try {
    const { data } = await getSupabaseAdmin().from('discovered_species').select(DISCOVERED_COLS).eq('slug', slug).maybeSingle();
    return data ? discoveredToFishSpecies(data as DiscoveredRow) : null;
  } catch { return null; }
}

/** Known spots: the guide's spots plus spots approved from members' suggestions. */
export async function knownSpots(): Promise<NamedPlace[]> {
  const places: NamedPlace[] = fishingSpots.map(s => ({ slug: s.slug, name: s.name, latitude: s.latitude, longitude: s.longitude }));
  try {
    const { data } = await getSupabaseAdmin().from('spots').select('slug,name,center_lat,center_lon').limit(2000);
    for (const r of data ?? []) places.push({ slug: r.slug, name: r.name, latitude: Number(r.center_lat), longitude: Number(r.center_lon) });
  } catch { /* the guide's own spots are enough */ }
  return places;
}

/** The guide spot a place belongs to: by its key when we know it, otherwise the nearest within 2 km. */
export async function resolveSpotKey(key: string | null | undefined, p: Partial<Point>): Promise<{ slug: string; name: string } | null> {
  const places = await knownSpots();
  const byKey = key ? places.find(x => x.slug === key) : undefined;
  if (byKey) return { slug: byKey.slug, name: byKey.name };
  if (!inUae(p)) return null;
  const near = nearestPlace(p, places, SPOT_RADIUS_KM);
  return near ? { slug: near.slug, name: near.name } : null;
}

/**
 * After a catch away from every known spot: when enough anglers have caught
 * fish within 500 m lately, put the place up for review as a possible spot.
 * Returns the new suggestion's id, or null.
 */
export async function maybeSuggestSpotFromCatches(userId: string, p: Point, now = Date.now()): Promise<string | null> {
  const db = getSupabaseAdmin();
  const deg = 0.01; // about 1 km either way; the exact distance is checked below
  const since = new Date(now - CLUSTER_DAYS * 86400000).toISOString();
  const { data: rows, error } = await db.from('catches').select('user_id,latitude,longitude,caught_at')
    .gte('caught_at', since).gte('latitude', p.latitude - deg).lte('latitude', p.latitude + deg)
    .gte('longitude', p.longitude - deg).lte('longitude', p.longitude + deg).limit(500);
  if (error) return null;
  const catches: GeoCatch[] = (rows ?? []).filter(r => r.latitude != null && r.longitude != null && r.caught_at)
    .map(r => ({ user_id: r.user_id, latitude: Number(r.latitude), longitude: Number(r.longitude), caught_at: r.caught_at }));
  if (!looksLikeNewSpot(p, catches, now)) return null;
  const centre = clusterCentre(p, catches);
  const { data: open } = await db.from('spot_contributions').select('latitude,longitude').in('status', ['pending', 'approved'])
    .gte('latitude', centre.latitude - deg).lte('latitude', centre.latitude + deg)
    .gte('longitude', centre.longitude - deg).lte('longitude', centre.longitude + deg).limit(50);
  const asPlaces = (open ?? []).map((r, i) => ({ slug: `c${i}`, name: '', latitude: Number(r.latitude), longitude: Number(r.longitude) }));
  if (nearestPlace(centre, asPlaces, CLUSTER_RADIUS_KM)) return null;
  const near = catches.filter(c => kmBetween(centre, c) <= CLUSTER_RADIUS_KM * 1.5);
  const { data: made, error: insertError } = await db.from('spot_contributions').insert({
    user_id: userId,
    name: `Unnamed spot near ${centre.latitude.toFixed(3)}, ${centre.longitude.toFixed(3)}`,
    latitude: centre.latitude, longitude: centre.longitude,
    description: `Found from ${near.length} catches by ${new Set(near.map(c => c.user_id)).size} anglers in the last ${CLUSTER_DAYS} days, with no known spot within 2 km. Check the place and give it a name before approving.`,
    source: 'catch_cluster', status: 'pending',
  }).select('id').single();
  if (insertError) { console.error('[field-data] cluster suggestion', insertError.message); return null; }
  return made.id;
}

export type ReportInput = {
  userId: string; auditId: string | null; species: string; scientificName: string; family: string | null;
  confidence: number; kind: DiscoveryKind; assessment: Record<string, unknown>; photoUrl: string | null; latitude: number | null; longitude: number | null;
};

/** Saves a species report unless the same angler reported the same fish in the last 24 hours. Returns the report id. */
export async function recordSpeciesReport(r: ReportInput, now = Date.now()): Promise<string | null> {
  const db = getSupabaseAdmin();
  const { data: recent } = await db.from('species_reports').select('id,scientific_name,created_at').eq('user_id', r.userId)
    .gte('created_at', new Date(now - 24 * 3600 * 1000).toISOString()).limit(50);
  if (recent && alreadyReported(recent, r.scientificName, now)) {
    return recent.find(x => x.scientific_name.toLowerCase() === r.scientificName.toLowerCase())?.id ?? null;
  }
  const { data, error } = await db.from('species_reports').insert({
    user_id: r.userId, identify_audit_id: r.auditId, species: r.species.slice(0, 120), scientific_name: r.scientificName.slice(0, 120),
    family: r.family?.slice(0, 80) ?? null, confidence_pct: Math.min(1, Math.max(0, r.confidence)), kind: r.kind, ai_assessment: r.assessment,
    photo_url: r.photoUrl, latitude: r.latitude, longitude: r.longitude,
  }).select('id').single();
  if (error) { console.error('[field-data] species report', error.message); return null; }
  return data.id;
}

/** Stores a photo sent as base64 so a reviewer can see what was reported. Returns its public address or null. */
export async function storeReportPhoto(base64: string, mime: string): Promise<string | null> {
  try {
    const bytes = Buffer.from(base64, 'base64');
    if (bytes.length > 8_000_000) return null;
    const clean = await stripMetadata(bytes, mime);
    const db = getSupabaseAdmin(), path = `reports/${crypto.randomUUID()}.jpg`;
    const up = await db.storage.from('catches').upload(path, clean, { contentType: 'image/jpeg' });
    if (up.error) return null;
    return db.storage.from('catches').getPublicUrl(path).data.publicUrl;
  } catch { return null; }
}

/** Re-encodes a photo as JPEG without location or camera details, at most 2000 px across. */
export async function stripMetadata(bytes: Uint8Array, _mime: string): Promise<Buffer> {
  const sharp = (await import('sharp')).default;
  return sharp(bytes).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
}

/** Approved anglers' photos of a spot, newest first, with the name they show publicly. */
export async function approvedSpotPhotos(key: string, limit = 24) {
  const { data } = await getSupabaseAdmin().from('spot_photos').select('id,photo_url,caption,created_at,profiles!spot_photos_user_id_fkey(username,display_name)')
    .eq('spot_key', key).eq('status', 'approved').order('created_at', { ascending: false }).limit(limit);
  return (data ?? []).map(r => {
    const p = (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles) as { username?: string; display_name?: string } | null;
    return { id: r.id, url: r.photo_url, caption: r.caption, username: p?.display_name || p?.username || null, created_at: r.created_at };
  });
}


/** Species caught at a spot in the last 60 days from public catches, most caught first. No places, times or names. */
export async function recentCatchesAt(slug: string, days = 60): Promise<{ species: string; count: number }[]> {
  const { data } = await getSupabaseAdmin().from('catches').select('species').eq('spot_key', slug).eq('is_public', true)
    .eq('identification_status', 'identified').gte('caught_at', new Date(Date.now() - days * 86400000).toISOString()).limit(500);
  const counts = new Map<string, number>();
  for (const r of data ?? []) { const k = String(r.species ?? '').trim(); if (k && !/^unnamed_/i.test(k)) counts.set(k, (counts.get(k) ?? 0) + 1); }
  return [...counts].map(([species, count]) => ({ species, count })).sort((a, b) => b.count - a.count).slice(0, 12);
}
