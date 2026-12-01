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

/** Takes down boats and dealers' goods whose licences have run out, and tells the people concerned. */
export async function syncLicences() {
  const db = getSupabaseAdmin();
  const tell = async (user: string, title: string, body: string, link: string) => { const { error } = await db.from('notifications').insert({ user_id: user, type: 'charter_booking', title, body, link }); if (error) console.error('[licences]', error.message); };
  const [boats, goods] = await Promise.all([db.rpc('pause_unlicensed_charters'), db.rpc('sync_dealer_licences')]);
  if (boats.error || goods.error) throw new Error((boats.error ?? goods.error)!.message);
  for (const b of boats.data as { operator_id: string; name: string }[]) await tell(b.operator_id, 'Your boat is not shown', `${b.name}: a licence or certificate has expired.`, '/operator');
  for (const g of goods.data as { user_id: string; paused: number }[]) await tell(g.user_id, 'Some of your goods are hidden', `${g.paused} not covered by a current trade licence.`, '/dealers/join');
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
