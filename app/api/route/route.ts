/**
 * GET /api/route?from=lat,lon&to=lat,lon&mode=car|foot  (public)
 *
 * A road or footpath route for Ocean Sentinel's in-app guidance, from the
 * OpenStreetMap routing service run by FOSSGIS (routing.openstreetmap.de).
 * The positions are passed on to work out the route and are not stored.
 *
 * → { distance (m), duration (s), geometry: [[lat, lon], …],
 *     steps: [{ type, modifier, name, ref, exit, distance, lat, lon }],
 *     end_gap (m from where the route ends to the destination),
 *     attribution }
 * 502 when the routing service cannot route; the app then guides by compass.
 */
import { NextRequest, NextResponse } from 'next/server';

const UA = 'UAEAngler/1.0 (+https://uaeangler.com; Ocean Sentinel spot guide)';
const PER_MIN = 30;
const hits = new Map<string, { n: number; at: number }>();

function point(v: string | null): { lat: number; lon: number } | null {
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(v ?? '');
  if (!m) return null;
  const lat = Number(m[1]), lon = Number(m[2]);
  // The UAE and the roads just across its borders.
  return lat >= 21 && lat <= 27.5 && lon >= 50.5 && lon <= 57.5 ? { lat, lon } : null;
}

/** Keeps at most max points, always including the last, so long routes stay small. */
function thin<T>(pts: T[], max: number): T[] {
  if (pts.length <= max) return pts;
  const step = pts.length / max, out: T[] = [];
  for (let i = 0; i < max - 1; i++) out.push(pts[Math.floor(i * step)]);
  out.push(pts[pts.length - 1]);
  return out;
}

const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
};

type OsrmStep = { distance: number; duration: number; name?: string; ref?: string; maneuver: { type: string; modifier?: string; exit?: number; location: [number, number] } };

export async function GET(req: NextRequest) {
  const from = point(req.nextUrl.searchParams.get('from')), to = point(req.nextUrl.searchParams.get('to'));
  const mode = req.nextUrl.searchParams.get('mode') === 'foot' ? 'foot' : 'car';
  if (!from || !to) return NextResponse.json({ error: 'from and to must be lat,lon in the UAE' }, { status: 400 });

  // A light per-address limit; the routing service is shared and free.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now(), h = hits.get(ip);
  if (h && now - h.at < 60_000) { if (++h.n > PER_MIN) return NextResponse.json({ error: 'Too many route requests. Wait a minute.' }, { status: 429 }); }
  else hits.set(ip, { n: 1, at: now });
  if (hits.size > 5000) hits.clear();

  const url = `https://routing.openstreetmap.de/routed-${mode}/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson&steps=true`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(9000), cache: 'no-store' });
    const data = await res.json();
    const r = data?.routes?.[0];
    if (!res.ok || data?.code !== 'Ok' || !r) return NextResponse.json({ error: 'No route found' }, { status: 502 });
    const coords: [number, number][] = r.geometry.coordinates.map(([lon, lat]: [number, number]) => [Number(lat.toFixed(6)), Number(lon.toFixed(6))]);
    const steps = (r.legs?.[0]?.steps ?? []).map((s: OsrmStep) => ({
      type: s.maneuver.type, modifier: s.maneuver.modifier ?? null, exit: s.maneuver.exit ?? null,
      name: s.name || null, ref: s.ref || null, distance: Math.round(s.distance), duration: Math.round(s.duration),
      lat: s.maneuver.location[1], lon: s.maneuver.location[0],
    }));
    const end = coords[coords.length - 1];
    return NextResponse.json({
      mode, distance: Math.round(r.distance), duration: Math.round(r.duration),
      geometry: thin(coords, 2000), steps,
      end_gap: Math.round(metres({ lat: end[0], lon: end[1] }, to)),
      attribution: '© OpenStreetMap contributors',
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'The routing service did not answer' }, { status: 502 });
  }
}
