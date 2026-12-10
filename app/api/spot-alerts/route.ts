import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal, getUserSupabase } from '@/lib/api-auth';

/**
 * "Go fishing" alerts for followed spots. Free.
 *   GET                      → { spots: [{ spot_key, name }] }
 *   POST { spot_key, name, latitude, longitude }
 *   DELETE ?spot=<spot_key>
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { data, error } = await getUserSupabase(auth.token).from('spot_alerts').select('spot_key,name').order('created_at');
  if (error) return NextResponse.json({ error: 'Could not load your alerts.' }, { status: 500 });
  return NextResponse.json({ spots: data });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const b = await req.json().catch(() => ({}));
  const spot_key = String(b.spot_key ?? ''), name = String(b.name ?? '').trim();
  const latitude = Number(b.latitude), longitude = Number(b.longitude);
  if (!/^[a-z0-9-]{2,80}$/.test(spot_key) || name.length < 2 || name.length > 80
    || !(latitude >= 22 && latitude <= 26.6) || !(longitude >= 51 && longitude <= 56.9)) {
    return NextResponse.json({ error: 'That spot can’t be followed.' }, { status: 400 });
  }
  const { error } = await getUserSupabase(auth.token).from('spot_alerts')
    .upsert({ user_id: auth.user.id, spot_key, name, latitude, longitude }, { onConflict: 'user_id,spot_key', ignoreDuplicates: true });
  if (error) {
    const full = error.code === '42501';
    return NextResponse.json({ error: full ? 'You can follow up to 10 spots.' : 'Could not save the alert.' }, { status: full ? 409 : 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const spot = req.nextUrl.searchParams.get('spot') ?? '';
  const { error } = await getUserSupabase(auth.token).from('spot_alerts').delete().eq('spot_key', spot);
  if (error) return NextResponse.json({ error: 'Could not remove the alert.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
