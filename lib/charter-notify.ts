import { getSupabaseAdmin } from './supabase-admin';
import { sendCharterBookingEmail } from './email';

type Booking = { id: string; ref: string; boat_name: string; trip_name: string; starts_at: string; guest_id: string; operator_id: string; status: string };
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** A site notification, plus an email when the person needs to act. Never fails the booking itself. */
export async function notifyBooking(b: Booking, to: 'guest' | 'operator', title: string, email = true) {
  const db = getSupabaseAdmin(), user = to === 'guest' ? b.guest_id : b.operator_id, body = `${b.boat_name}, ${b.trip_name}, ${when(b.starts_at)} (${b.ref})`;
  try {
    const { error } = await db.from('notifications').insert({ user_id: user, type: 'charter_booking', title, body, link: `/charter-bookings/${b.id}` });
    if (error) console.error('[charter notify]', error.message);
    if (!email) return;
    const { data } = await db.auth.admin.getUserById(user);
    if (data.user?.email && data.user.email_confirmed_at) await sendCharterBookingEmail(data.user.email, title, body, b.id);
  } catch (e) { console.error('[charter notify]', e instanceof Error ? e.message : 'failed'); }
}

/** Closes requests whose time is up and trips that have finished. */
export async function tidyCharterBookings() {
  const { data, error } = await getSupabaseAdmin().rpc('tidy_charter_bookings');
  if (error) throw new Error(error.message);
  for (const b of (data ?? []) as Booking[]) {
    if (b.status === 'expired') { await notifyBooking(b, 'guest', 'Your charter request has expired'); await notifyBooking(b, 'operator', 'A charter request has expired', false); }
    else await notifyBooking(b, 'guest', 'How was your trip? Leave a review');
  }
  return data?.length ?? 0;
}
