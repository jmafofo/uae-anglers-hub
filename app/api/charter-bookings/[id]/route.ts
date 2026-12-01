import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { bookingAction, contactsShared, maskContacts } from '@/lib/charter-bookings';
import { sendCharterReviewAlert } from '@/lib/email';
import { paymentsOpen } from '@/lib/charter-payments';
import { notifyBooking } from '@/lib/charter-notify';

type Ctx = { params: Promise<{ id: string }> };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
async function mine(req: NextRequest, { params }: Ctx) {
  const auth = await requireAuth(req); if (!auth.ok) return { response: auth.response };
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return { response: fail('Booking not found.', 404) };
  const { data, error } = await getSupabaseAdmin().from('charter_bookings').select('*').eq('id', id.data).or(`guest_id.eq.${auth.user.id},operator_id.eq.${auth.user.id}`).maybeSingle();
  if (error) return { response: fail('Please try again.', 503) };
  if (!data) return { response: fail('Booking not found.', 404) };
  return { me: auth.user.id, b: data, role: data.guest_id === auth.user.id ? 'guest' as const : 'operator' as const };
}
export async function GET(req: NextRequest, ctx: Ctx) {
  const x = await mine(req, ctx); if (x.response) return x.response;
  const { b, role, me } = x, db = getSupabaseAdmin();
  const [messages, review, report, guest, operator, boat] = await Promise.all([
    db.from('charter_messages').select('id,sender_id,body,created_at').eq('booking_id', b.id).order('created_at').limit(500),
    db.from('charter_reviews').select('rating,body,reply').eq('booking_id', b.id).maybeSingle(),
    db.from('charter_reports').select('body,outcome,note,created_at').eq('booking_id', b.id).maybeSingle(),
    db.from('profiles').select('username,display_name').eq('id', b.guest_id).maybeSingle(),
    db.from('charter_operators').select('business_name,contact_name,phone').eq('user_id', b.operator_id).maybeSingle(),
    db.from('charters').select('slug,meeting_point').eq('id', b.charter_id).maybeSingle(),
  ]);
  if (messages.error || review.error || report.error || guest.error || operator.error || boat.error) return fail('Please try again.', 503);
  const share = contactsShared(b.status);
  return NextResponse.json({
    role, ref: b.ref, boat: b.boat_name, slug: boat.data?.slug, trip: b.trip_name, startsAt: b.starts_at, endsAt: b.ends_at, guests: b.guests, note: b.note, status: b.status, expiresAt: b.expires_at, proposedAt: b.proposed_starts_at,
    price: b.price_fils, deposit: b.deposit_fils, commission: b.commission_fils, cancelledBy: b.cancelled_by, refund: b.refund_fils,
    with: role === 'guest' ? operator.data?.business_name : guest.data?.display_name || guest.data?.username || 'Guest',
    contact: share && role === 'guest' ? { name: operator.data?.contact_name, phone: operator.data?.phone, meetingPoint: boat.data?.meeting_point } : null,
    messages: messages.data.map(m => ({ id: m.id, mine: m.sender_id === me, body: m.body, at: m.created_at })), canPay: role === 'guest' && b.status === 'accepted' && paymentsOpen(), review: review.data, report: report.data,
  });
}
export async function POST(req: NextRequest, ctx: Ctx) {
  const x = await mine(req, ctx); if (x.response) return x.response;
  const p = bookingAction.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the form.', 400);
  const { b, me, role } = x, a = p.data, db = getSupabaseAdmin(), other = role === 'guest' ? 'operator' : 'guest';
  const only = { accept: 'operator', decline: 'operator', propose: 'operator', reply: 'operator', acceptDate: 'guest', review: 'guest', report: 'guest', cancel: null, message: null }[a.action];
  if (only && only !== role) return fail('Not available for this booking.', 403);

  if (a.action === 'message') {
    if (['declined', 'expired', 'cancelled'].includes(b.status)) return fail('This booking is closed.', 409);
    const { count } = await db.from('charter_messages').select('id', { count: 'exact', head: true }).eq('booking_id', b.id).eq('sender_id', me).gt('created_at', new Date(Date.now() - 600000).toISOString());
    if ((count ?? 0) >= 20) return fail('Please wait a few minutes before sending more.', 429);
    const { error } = await db.from('charter_messages').insert({ booking_id: b.id, sender_id: me, body: contactsShared(b.status) ? a.body : maskContacts(a.body) });
    if (error) return fail('Could not send.', 503);
    await notifyBooking(b, other, 'New message about your charter', (count ?? 0) === 0); // one email for a burst of messages
    return NextResponse.json({ ok: true });
  }
  if (a.action === 'reply') {
    const { data, error } = await db.from('charter_reviews').update({ reply: a.body, replied_at: new Date().toISOString() }).eq('booking_id', b.id).is('reply', null).select('id');
    if (error) return fail('Could not save.', 503);
    return data.length ? NextResponse.json({ ok: true }) : fail('There is no review to answer, or you have already replied.', 409);
  }
  const call = a.action === 'accept' || a.action === 'decline' ? db.rpc('decide_charter', { p_operator: me, p_booking: b.id, p_accept: a.action === 'accept' })
    : a.action === 'cancel' ? db.rpc('cancel_charter', { p_actor: me, p_booking: b.id })
    : a.action === 'propose' ? db.rpc('propose_charter_date', { p_operator: me, p_booking: b.id, p_date: a.date })
    : a.action === 'acceptDate' ? db.rpc('accept_charter_date', { p_guest: me, p_booking: b.id })
    : a.action === 'report' ? db.rpc('report_charter', { p_guest: me, p_booking: b.id, p_body: a.body })
    : db.rpc('review_charter', { p_guest: me, p_booking: b.id, p_rating: a.rating, p_body: a.body });
  const { data, error } = await call;
  if (error) return error.code === 'P0001' ? fail(error.message, 409) : fail('Please try again.', 503);
  if (a.action === 'accept' || a.action === 'decline') for (const row of data) await notifyBooking(row, 'guest', row.status === 'accepted' ? 'Your charter request was accepted' : 'Your charter request was declined');
  else if (a.action === 'cancel') await notifyBooking(b, other, b.status === 'requested' ? 'A charter request was withdrawn' : 'Your charter booking was cancelled');
  else if (a.action === 'propose') await notifyBooking(data, 'guest', 'Weather: a new date is offered for your trip');
  else if (a.action === 'acceptDate') await notifyBooking(data, 'operator', 'The guest accepted the new date');
  else if (a.action === 'report') {
    await notifyBooking(b, 'operator', 'A guest reported a problem with a trip');
    await sendCharterReviewAlert(`Problem reported: ${b.ref}`).catch(e => console.error('[charter alert]', e instanceof Error ? e.message : 'failed'));
  } else await notifyBooking(b, 'operator', 'You have a new review');
  return NextResponse.json({ ok: true });
}
