/**
 * Server-only: spots anglers added (approved), and the parking or launch
 * points anglers marked, joined onto the guide's own spots.
 */
import { unstable_cache } from 'next/cache';
import { getSupabaseAdmin } from './supabase-admin';
import { fishingSpots, getSpotBySlug, HIDDEN_SPOT_SLUGS, type FishingSpot, type SpotAccessPoint } from './spots';
import { rowToSpot, type SpotRow } from './spot-guide';

export const SPOTS_TAG = 'spots';
const STATIC_SLUGS = new Set(fishingSpots.map(s => s.slug));
const COLS = 'id,slug,name,emirate,center_lat,center_lon,access_type,default_species,default_access,best_time,facilities,description,photo_url,translations,created_at';

type Loaded = { spots: FishingSpot[]; parking: Record<string, SpotAccessPoint> };

async function load(): Promise<Loaded> {
  const db = getSupabaseAdmin();
  const [spotsRes, wpRes] = await Promise.all([
    db.from('spots').select(COLS).eq('verified', true).order('created_at', { ascending: false }).limit(2000),
    db.from('spot_waypoints').select('latitude,longitude,kind,confirm_count,spot:spots(slug)')
      .in('kind', ['parking', 'launch']).eq('verified', true).eq('is_private', false).order('confirm_count', { ascending: false }).limit(2000),
  ]);
  const spots = ((spotsRes.data ?? []) as SpotRow[]).filter(r => !STATIC_SLUGS.has(r.slug) && !HIDDEN_SPOT_SLUGS.has(r.slug)).map(rowToSpot);
  const parking: Record<string, SpotAccessPoint> = {};
  for (const w of (wpRes.data ?? []) as unknown as { latitude: number; longitude: number; kind: 'parking' | 'launch'; spot: { slug: string } | null }[]) {
    const slug = w.spot?.slug;
    if (slug && !parking[slug]) parking[slug] = { latitude: Number(w.latitude), longitude: Number(w.longitude), kind: w.kind };
  }
  return { spots, parking };
}

const cached = unstable_cache(async () => {
  try { return await load(); } catch { return { spots: [], parking: {} } as Loaded; }
}, ['community-spots-v2'], { revalidate: 600, tags: [SPOTS_TAG] });

function withParking(s: FishingSpot, parking: Record<string, SpotAccessPoint>): FishingSpot {
  return parking[s.slug] ? { ...s, parking: parking[s.slug] } : s;
}

/** Spots anglers added and we approved, newest first. Never throws. */
export async function loadCommunitySpots(): Promise<FishingSpot[]> {
  const { spots, parking } = await cached();
  return spots.map(s => withParking(s, parking));
}

/** The guide's spots followed by anglers' spots, each with its parking point when known. */
export async function allGuideSpots(): Promise<FishingSpot[]> {
  const { spots, parking } = await cached();
  return [...fishingSpots, ...spots].map(s => withParking(s, parking));
}

/** Any spot by its address, the guide's own or an angler's. */
export async function findGuideSpot(slug: string): Promise<FishingSpot | undefined> {
  const { spots, parking } = await cached();
  const s = getSpotBySlug(slug) ?? spots.find(x => x.slug === slug);
  return s && withParking(s, parking);
}
