import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { bookingsOpen, maskContacts, requestInput } from '@/lib/charter-bookings';
import { notifyBooking } from '@/lib/charter-notify';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const { data, error } = await getSupabaseAdmin().from('charter_bookings').select('id,ref,boat_name,trip_name,starts_at,guests,status,expires_at,guest_id').or(`guest_id.eq.${auth.user.id},operator_id.eq.${auth.user.id}`).order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: 'Bookings are unavailable.' }, { status: 503 });
  return NextResponse.json({ bookings: data.map(({ guest_id, ...b }) => ({ ...b, role: guest_id === auth.user.id ? 'guest' : 'operator' })) });
}
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  if (!bookingsOpen()) return NextResponse.json({ error: 'Online booking is not open yet.' }, { status: 503 });
  if (!auth.user.email_confirmed_at) return NextResponse.json({ error: 'Confirm your email address first.' }, { status: 403 });
  const p = requestInput.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Choose a trip, a date and the number of guests.' }, { status: 400 });
  const b = p.data;
  const { data, error } = await getSupabaseAdmin().rpc('request_charter', { p_guest: auth.user.id, p_key: b.key, p_trip: b.tripId, p_date: b.date, p_guests: b.guests, p_note: maskContacts(b.note) });
  if (error) return NextResponse.json({ error: error.code === 'P0001' ? error.message : 'Could not send the request. Please try again.' }, { status: error.code === 'P0001' ? 409 : 503 });
  await notifyBooking(data, 'operator', data.status === 'accepted' ? 'New instant booking' : 'New charter request: answer within 24 hours');
  return NextResponse.json({ id: data.id });
}
