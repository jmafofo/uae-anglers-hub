'use client';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';
import { STATUS_TEXT, timeLeft, type BookingStatus } from '@/lib/charter-bookings';
import { CANCELLATION_TEXT, daysBefore } from '@/lib/charter-portal';

type Detail = { role: 'guest' | 'operator'; ref: string; boat: string; slug?: string; trip: string; startsAt: string; endsAt: string; guests: number; note: string; status: BookingStatus; expiresAt: string | null; proposedAt: string | null; price: number; deposit: number; commission: number; cancelledBy: string | null; refund: number | null; with?: string; contact: { name?: string; phone?: string; meetingPoint?: string } | null; messages: { id: string; mine: boolean; body: string; at: string }[]; canPay?: boolean; review: { rating: number; body: string; reply: string | null } | null; report: { body: string; outcome: 'full' | 'half' | 'none' | null; note: string | null } | null };
const aed = (f: number) => `AED ${(f / 100).toLocaleString('en-AE')}`;
const when = (d: string) => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const card = 'mt-5 rounded-2xl border border-slate-200 bg-white p-6';
const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 [color-scheme:light]';

export default function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [b, setB] = useState<Detail | null>(null), [message, setMessage] = useState('Loading…'), [now, setNow] = useState(0), [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false), [text, setText] = useState('');
  const load = useCallback(async () => {
    const r = await fetch(`/api/charter-bookings/${id}`, { headers: await getAuthHeaders() }), d = await r.json();
    if (r.ok) { setB(d); setNow(Date.now()); setMessage(''); } else setMessage(r.status === 401 ? 'out' : d.error);
  }, [id]);
  useEffect(() => { load().catch(() => setMessage('This booking is unavailable.')); const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, [load]);
  async function act(body: Record<string, unknown>) {
    setBusy(true); setMessage('');
    try { const r = await fetch(`/api/charter-bookings/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw new Error(d.error); setConfirm(false); await load(); setBusy(false); return true; }
    catch (e) { setMessage(e instanceof Error && e.message ? e.message : 'Please try again.'); setBusy(false); return false; }
  }
  async function pay() {
    setBusy(true); setMessage('');
    try { const r = await fetch(`/api/charter-bookings/${id}/pay`, { method: 'POST', headers: await getAuthHeaders() }), d = await r.json(); if (!r.ok) throw new Error(d.error); window.location.assign(d.url); }
    catch (e) { setMessage(e instanceof Error && e.message ? e.message : 'Please try again.'); setBusy(false); }
  }
  if (!b) return <main className="min-h-screen bg-slate-50 px-5 pt-28"><p role="status" className="mx-auto max-w-3xl">{message === 'out' ? <Link href={`/login?next=/charter-bookings/${id}`} className="text-teal-800 underline">Sign in to see this booking</Link> : message}</p></main>;
  const guest = b.role === 'guest', open = ['requested', 'accepted', 'confirmed', 'rescheduling'].includes(b.status), closed = ['declined', 'expired', 'cancelled'].includes(b.status);
  const days = daysBefore(new Date(now), new Date(b.startsAt));
  const cost = b.status === 'rescheduling' || !guest || days >= 3 ? `The guest is refunded ${aed(b.deposit)} in full.` : days === 2 ? `You are refunded ${aed(b.deposit - Math.floor(b.deposit / 2))}, half the deposit.` : 'The deposit is not refunded.';
  const day = <form onSubmit={e => { e.preventDefault(); act({ action: 'propose', date: new FormData(e.currentTarget).get('date') }); }} className="mt-4 flex flex-wrap items-end gap-3"><label className="text-sm">{b.status === 'rescheduling' ? 'Offer another date' : 'Bad weather? Offer a new date'}<input type="date" name="date" required className={field} /></label><button disabled={busy} className="coastal-button secondary disabled:opacity-50">Offer date</button></form>;
  return <main className="min-h-screen bg-slate-50 px-5 pb-24 pt-28 text-slate-900"><div className="mx-auto max-w-3xl">
    <Link href="/charter-bookings" className="text-sm text-teal-800 underline">Charter bookings</Link>
    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3"><h1 className="font-serif text-4xl">{b.boat}</h1><span className="font-medium text-teal-800">{STATUS_TEXT[b.status]}</span></div>
    <p className="mt-1 text-slate-700">{b.trip} with {b.with} · {b.ref}</p>
    {message && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">{message}</p>}
    <section className={card}><dl className="grid gap-4 sm:grid-cols-2">
      <div><dt className="text-sm text-slate-600">Starts, UAE time</dt><dd>{when(b.startsAt)}</dd></div><div><dt className="text-sm text-slate-600">Guests</dt><dd>{b.guests}</dd></div>
      <div><dt className="text-sm text-slate-600">Deposit</dt><dd>{aed(b.deposit)}{!guest && <span className="block text-sm text-slate-600">{aed(b.deposit - b.commission)} to you 48 hours after the trip</span>}</dd></div><div><dt className="text-sm text-slate-600">On the day</dt><dd>{aed(b.price - b.deposit)}</dd></div>
      {b.note && <div className="sm:col-span-2"><dt className="text-sm text-slate-600">Guest’s note</dt><dd className="whitespace-pre-line">{b.note}</dd></div>}
      {b.contact && <div className="sm:col-span-2"><dt className="text-sm text-slate-600">Operator contact and meeting point</dt><dd>{b.contact.name}, <a className="text-teal-800 underline" href={`tel:${b.contact.phone}`}>{b.contact.phone}</a>. {b.contact.meetingPoint}</dd></div>}
    </dl>
      {['requested', 'accepted'].includes(b.status) && <p className="mt-5 rounded-lg bg-[#f1f6f5] p-3 font-medium" role="timer">{timeLeft(b.expiresAt, now)} {b.status === 'requested' ? (guest ? 'for the operator to answer' : 'to answer') : (guest ? 'to pay the deposit' : 'for the guest to pay the deposit')}.</p>}
      {b.status === 'rescheduling' && b.proposedAt && <p className="mt-5 rounded-lg bg-[#f1f6f5] p-3">New date offered because of weather: <strong>{when(b.proposedAt)}</strong></p>}
      {b.status === 'cancelled' && <p className="mt-5">Cancelled by {b.cancelledBy === 'weather' ? 'agreement: no new date worked' : b.cancelledBy}.{b.refund !== null && ` Refund due to the guest: ${aed(b.refund)}.`}</p>}
      {open && now > 0 && <div className="mt-5 flex flex-wrap gap-3">
        {!guest && b.status === 'requested' && <><button disabled={busy} onClick={() => act({ action: 'accept' })} className="coastal-button disabled:opacity-50">Accept</button><button disabled={busy} onClick={() => act({ action: 'decline' })} className="coastal-button secondary disabled:opacity-50">Decline</button></>}
        {b.canPay && <button disabled={busy} onClick={pay} className="coastal-button disabled:opacity-50">Pay {aed(b.deposit)} deposit</button>}
        {guest && b.status === 'rescheduling' && <button disabled={busy} onClick={() => act({ action: 'acceptDate' })} className="coastal-button disabled:opacity-50">Accept new date</button>}
        {!(b.status === 'requested' && !guest) && !confirm && <button onClick={() => setConfirm(true)} className="coastal-button secondary">{b.status === 'rescheduling' ? 'No date works' : b.status === 'requested' ? 'Withdraw request' : 'Cancel booking'}</button>}
        {confirm && <div className="w-full rounded-lg border border-red-200 bg-red-50 p-4"><p>{['requested', 'accepted'].includes(b.status) ? 'No deposit has been paid, so nothing is owed.' : cost}</p><div className="mt-3 flex gap-3"><button disabled={busy} onClick={() => act({ action: 'cancel' })} className="coastal-button disabled:opacity-50">Yes, cancel it</button><button onClick={() => setConfirm(false)} className="coastal-button secondary">Keep it</button></div></div>}
      </div>}
      {!guest && ['confirmed', 'rescheduling'].includes(b.status) && day}
      {open && <p className="mt-5 text-sm text-slate-600">{CANCELLATION_TEXT}</p>}
    </section>
    <section className={card}><h2 className="font-serif text-2xl">Messages</h2>
      <ul className="mt-4 space-y-3">{b.messages.map(m => <li key={m.id} className={`max-w-[85%] rounded-xl p-3 ${m.mine ? 'ml-auto bg-[#23675e] text-white' : 'bg-slate-100'}`}><p className="whitespace-pre-line break-words">{m.body}</p><p className="mt-1 text-xs">{new Date(m.at).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p></li>)}</ul>
      {!closed ? <form className="mt-4" onSubmit={async e => { e.preventDefault(); if (await act({ action: 'message', body: text })) setText(''); }}><label className="text-sm">Message {b.with}<textarea value={text} onChange={e => setText(e.target.value)} required maxLength={2000} rows={3} className={field} /></label>{!b.contact && guest && <p className="mt-1 text-sm text-slate-600">Phone numbers and emails are hidden until the booking is confirmed.</p>}<button disabled={busy || !text.trim()} className="coastal-button mt-3 disabled:opacity-50">Send</button></form> : <p className="mt-3 text-slate-600">This booking is closed.</p>}
    </section>
    {(b.report || (guest && now > 0 && ['confirmed', 'completed'].includes(b.status) && Date.parse(b.startsAt) <= now && now - Date.parse(b.endsAt) <= 48 * 3600e3)) && <section className={card}><h2 className="font-serif text-2xl">{b.report ? 'Problem reported' : 'Something went wrong?'}</h2>
      {b.report ? <><p className="mt-3 whitespace-pre-line">{b.report.body}</p><p className="mt-3 font-medium">{b.report.outcome === null ? 'UAEAngler is looking into it. Both sides can add details in the messages.' : b.report.outcome === 'full' ? `Decision: the full deposit of ${aed(b.deposit)} is due back to the guest.` : b.report.outcome === 'half' ? `Decision: ${aed(b.refund ?? 0)} of the deposit is due back to the guest.` : 'Decision: no refund.'}</p>{b.report.note && <p>{b.report.note}</p>}</>
        : <><p className="mt-1 text-slate-700">If the operator did not turn up, or the trip was not as described, tell us within 48 hours of it ending. We decide the refund.</p><form className="mt-3" onSubmit={e => { e.preventDefault(); act({ action: 'report', body: new FormData(e.currentTarget).get('body') }); }}><label className="text-sm">What happened?<textarea name="body" required minLength={10} maxLength={2000} rows={4} className={field} /></label><button disabled={busy} className="coastal-button secondary mt-3 disabled:opacity-50">Report a problem</button></form></>}
    </section>}
    {b.status === 'completed' && <section className={card}><h2 className="font-serif text-2xl">Review</h2>
      {b.review ? <><p className="mt-3 font-medium">{b.review.rating} out of 5</p><p className="whitespace-pre-line">{b.review.body}</p>{b.review.reply && <p className="mt-3 border-l-2 border-teal-700 pl-3"><strong>Operator:</strong> {b.review.reply}</p>}
        {!guest && !b.review.reply && <form className="mt-4" onSubmit={e => { e.preventDefault(); act({ action: 'reply', body: new FormData(e.currentTarget).get('body') }); }}><label className="text-sm">Your reply, once<textarea name="body" required minLength={2} maxLength={1000} rows={3} className={field} /></label><button disabled={busy} className="coastal-button mt-3">Reply</button></form>}</>
      : guest ? <form className="mt-4" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act({ action: 'review', rating: Number(f.get('rating')), body: f.get('body') }); }}><fieldset><legend className="text-sm">Rating</legend><div className="mt-1 flex flex-wrap gap-4">{[5, 4, 3, 2, 1].map(n => <label key={n} className="flex items-center gap-1.5"><input type="radio" name="rating" value={n} required className="accent-[#23675e]" />{n}</label>)}</div></fieldset><label className="mt-3 block text-sm">How was it?<textarea name="body" required minLength={10} maxLength={2000} rows={4} className={field} /></label><button disabled={busy} className="coastal-button mt-3">Post review</button></form> : <p className="mt-3 text-slate-600">The guest has not left a review yet.</p>}
    </section>}
  </div></main>;
}
