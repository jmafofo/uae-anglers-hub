/**
 * POST /api/spots/suggest  — propose a brand-new fishing spot
 * GET  /api/spots/suggest  — list the caller's own proposals
 *
 * Use this when a waypoint POST to /api/spots/[slug]/waypoints
 * returns 422 ("outside this spot") — the location is genuinely
 * new and needs an admin review before it becomes a canonical spot.
 *
 * POST body (JSON):
 *   name           string  required, ≤ 80 chars
 *   latitude       number  required, UAE range
 *   longitude      number  required, UAE range
 *   emirate?       string
 *   access_type?   string
 *   description?   string  ≤ 1000 chars
 *   photo_url?     string  a photo uploaded with /api/uploads/catch-photo
 *   target_species? string[]
 *   access_notes?  string  ≤ 500 chars — how to get there
 *   best_time?     string  ≤ 200 chars
 *   parking_latitude?, parking_longitude?  where to leave the car or launch
 *   confirm_new?   boolean — send again with true after a 409 "near" reply
 *
 * 409 { error, near: { slug, name, metres } } when a known spot is within
 * 300 m: it is probably the same place.
 *
 * Rate limit: 5 proposals per user per hour.
 *
 * Auth: Bearer token required.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getUserSupabase } from '@/lib/api-auth';
import { knownSpots } from '@/lib/field-data-db';
import { nearestPlace } from '@/lib/field-data';
import { DUPLICATE_KM } from '@/lib/spot-guide';

const MAX_PER_HOUR = 5;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const sb = getUserSupabase(auth.token);
  const { data, error } = await sb
    .from('spot_contributions')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.error('[spots/suggest GET]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
  // Approved proposals link to their spot page.
  const ids = (data ?? []).map(c => c.approved_spot_id).filter(Boolean);
  const { data: spots } = ids.length ? await sb.from('spots').select('id,slug').in('id', ids) : { data: [] };
  const slugOf = new Map((spots ?? []).map(s => [s.id, s.slug]));
  return NextResponse.json({ contributions: (data ?? []).map(c => ({ ...c, slug: slugOf.get(c.approved_spot_id) ?? null })) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const name = String(body.name ?? '').trim().slice(0, 80);
  const lat = Number(body.latitude);
  const lon = Number(body.longitude);
  const emirate = body.emirate == null ? null : String(body.emirate);
  const accessType = body.access_type == null ? null : String(body.access_type);
  const description = body.description == null
    ? null
    : String(body.description).slice(0, 1000);
  const photoUrl = body.photo_url == null ? null : String(body.photo_url);
  const targetSpecies = Array.isArray(body.target_species)
    ? body.target_species.map(s => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 20)
    : [];
  const text = (v: unknown, max: number) => (v == null ? null : String(v).trim().slice(0, max) || null);
  const accessNotes = text(body.access_notes, 500);
  const bestTime = text(body.best_time, 200);
  const hasParking = body.parking_latitude != null && body.parking_longitude != null;
  const pLat = Number(body.parking_latitude), pLon = Number(body.parking_longitude);

  if (!name) return NextResponse.json({ error: 'name is required' }, { status: 400 });
  if (!Number.isFinite(lat) || lat < 22 || lat > 27) {
    return NextResponse.json({ error: 'latitude out of UAE range' }, { status: 400 });
  }
  if (!Number.isFinite(lon) || lon < 51 || lon > 57) {
    return NextResponse.json({ error: 'longitude out of UAE range' }, { status: 400 });
  }
  // Only photos uploaded here: they were checked and re-encoded without location data.
  const storage = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;
  if (photoUrl && !photoUrl.startsWith(storage)) {
    return NextResponse.json({ error: 'Upload the photo here instead of linking to it.' }, { status: 400 });
  }
  if (hasParking && (!Number.isFinite(pLat) || pLat < 22 || pLat > 27 || !Number.isFinite(pLon) || pLon < 51 || pLon > 57)) {
    return NextResponse.json({ error: 'parking point out of UAE range' }, { status: 400 });
  }

  if (body.confirm_new !== true) {
    const near = nearestPlace({ latitude: lat, longitude: lon }, await knownSpots(), DUPLICATE_KM);
    if (near) {
      return NextResponse.json(
        { error: 'A spot we already know is very close.', near: { slug: near.slug, name: near.name, metres: Math.round(near.km * 1000) } },
        { status: 409 },
      );
    }
  }

  const sb = getUserSupabase(auth.token);

  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await sb
    .from('spot_contributions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', auth.user.id)
    .gte('created_at', hourAgo);
  if ((count ?? 0) >= MAX_PER_HOUR) {
    return NextResponse.json(
      { error: `Rate limit — max ${MAX_PER_HOUR} proposals per hour` },
      { status: 429 },
    );
  }

  const { data, error } = await sb
    .from('spot_contributions')
    .insert({
      user_id: auth.user.id,
      name,
      emirate,
      latitude: lat,
      longitude: lon,
      access_type: accessType,
      description,
      photo_url: photoUrl,
      target_species: targetSpecies,
      access_notes: accessNotes,
      best_time: bestTime,
      parking_lat: hasParking ? pLat : null,
      parking_lon: hasParking ? pLon : null,
    })
    .select('*')
    .single();

  if (error) {
    console.error('[spots/suggest POST]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
  return NextResponse.json({ contribution: data }, { status: 201 });
}
