import { NextRequest, NextResponse } from 'next/server';
import { biteForecast } from '@/lib/bite-index';
import { getSpotBySlug } from '@/lib/spots';

/**
 * GET /api/bite-index?lat=25.27&lon=55.26  or  ?spot=<slug>
 * 7-day fish biting index for a point in UAE waters. Free: no AI, no sign-in.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const spot = q.get('spot') ? getSpotBySlug(q.get('spot')!) : null;
  const lat = spot ? spot.latitude : Number(q.get('lat'));
  const lon = spot ? spot.longitude : Number(q.get('lon'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 22 || lat > 26.6 || lon < 51 || lon > 56.9) {
    return NextResponse.json({ error: 'Give a spot, or lat and lon inside the UAE.' }, { status: 400 });
  }
  try {
    const forecast = await biteForecast(lat, lon);
    return NextResponse.json({ lat, lon, ...forecast }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=1800' } });
  } catch (e) {
    console.error('[bite-index]', e);
    return NextResponse.json({ error: 'The forecast is unavailable right now.' }, { status: 503 });
  }
}
