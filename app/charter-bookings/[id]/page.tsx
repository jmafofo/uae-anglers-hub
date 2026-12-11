'use client';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';
import { STATUS_TEXT, type BookingStatus } from '@/lib/charter-bookings';
import { daysBefore } from '@/lib/charter-portal';
import { useT } from '@/components/I18nProvider';
import { intlLocale } from '@/lib/i18n/config';
import { bookingStatus, timeLeftText } from '@/lib/i18n/shop';
import { rich } from '@/lib/i18n/rich';

type Detail = { role: 'guest' | 'operator'; ref: string; boat: string; slug?: string; trip: string; startsAt: string; endsAt: string; guests: number; note: string; status: BookingStatus; expiresAt: string | null; proposedAt: string | null; price: number; deposit: number; commission: number; cancelledBy: string | null; refund: number | null; with?: string; contact: { name?: string; phone?: string; meetingPoint?: string } | null; messages: { id: string; mine: boolean; body: string; at: string }[]; canPay?: boolean; review: { rating: number; body: string; reply: string | null } | null; report: { body: string; outcome: 'full' | 'half' | 'none' | null; note: string | null } | null };
const aed = (f: number) => `AED ${(f / 100).toLocaleString('en-AE')}`;
const when = (d: string, loc: string) => new Date(d).toLocaleString(loc, { timeZone: 'Asia/Dubai', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const card = 'mt-5 rounded-2xl border border-slate-200 bg-white p-6';
const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 [color-scheme:light]';

export default function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, dir, locale } = useT();
  const loc = intlLocale(locale);
  const [b, setB] = useState<Detail | null>(null), [message, setMessage] = useState(t('booking2.loading')), [now, setNow] = useState(0), [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false), [text, setText] = useState('');
  const load = useCallback(async () => {
    const r = await fetch(`/api/charter-bookings/${id}`, { headers: await getAuthHeaders() }), d = await r.json();
    if (r.ok) { setB(d); setNow(Date.now()); setMessage(''); } else setMessage(r.status === 401 ? 'out' : d.error);
  }, [id]);
  useEffect(() => { load().catch(() => setMessage(t('booking2.detail_unavailable'))); const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, [load, t]);
  async function act(body: Record<string, unknown>) {
    setBusy(true); setMessage('');
    try { const r = await fetch(`/api/charter-bookings/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw new Error(d.error); setConfirm(false); await load(); setBusy(false); return true; }
    catch (e) { setMessage(e instanceof Error && e.message ? e.message : t('booking2.try_again')); setBusy(false); return false; }
  }
  async function pay() {
    setBusy(true); setMessage('');
    try { const r = await fetch(`/api/charter-bookings/${id}/pay`, { method: 'POST', headers: await getAuthHeaders() }), d = await r.json(); if (!r.ok) throw new Error(d.error); window.location.assign(d.url); }
    catch (e) { setMessage(e instanceof Error && e.message ? e.message : t('booking2.try_again')); setBusy(false); }
  }
  if (!b) return <main dir={dir} className="min-h-screen bg-slate-50 px-5 pt-28"><p role="status" className="mx-auto max-w-3xl">{message === 'out' ? <Link href={`/login?next=/charter-bookings/${id}`} className="text-teal-800 underline">{t('booking2.sign_in_one')}</Link> : message}</p></main>;
  const guest = b.role === 'guest', open = ['requested', 'accepted', 'confirmed', 'rescheduling'].includes(b.status), closed = ['declined', 'expired', 'cancelled'].includes(b.status);
  const days = daysBefore(new Date(now), new Date(b.startsAt));
  const cost = b.status === 'rescheduling' || !guest || days >= 3 ? t('booking2.refund_full', { amount: aed(b.deposit) }) : days === 2 ? t('booking2.refund_half', { amount: aed(b.deposit - Math.floor(b.deposit / 2)) }) : t('booking2.refund_none');
  const day = <form onSubmit={e => { e.preventDefault(); act({ action: 'propose', date: new FormData(e.currentTarget).get('date') }); }} className="mt-4 flex flex-wrap items-end gap-3"><label className="text-sm">{b.status === 'rescheduling' ? t('booking2.offer_another') : t('booking2.bad_weather')}<input type="date" name="date" required className={field} /></label><button disabled={busy} className="coastal-button secondary disabled:opacity-50">{t('booking2.offer_date')}</button></form>;
  return <main dir={dir} className="min-h-screen bg-slate-50 px-5 pb-24 pt-28 text-slate-900"><div className="mx-auto max-w-3xl">
    <Link href="/charter-bookings" className="text-sm text-teal-800 underline">{t('booking2.title')}</Link>
    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3"><h1 className="font-serif text-4xl">{b.boat}</h1><span className="font-medium text-teal-800">{bookingStatus(t, b.status, STATUS_TEXT[b.status])}</span></div>
    <p className="mt-1 text-slate-700">{t('booking2.trip_with', { trip: b.trip, with: b.with ?? '', ref: b.ref })}</p>
    {message && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">{message}</p>}
    <section className={card}><dl className="grid gap-4 sm:grid-cols-2">
      <div><dt className="text-sm text-slate-600">{t('booking2.starts')}</dt><dd>{when(b.startsAt, loc)}</dd></div><div><dt className="text-sm text-slate-600">{t('booking2.guests_label')}</dt><dd>{b.guests}</dd></div>
      <div><dt className="text-sm text-slate-600">{t('booking2.deposit')}</dt><dd>{aed(b.deposit)}{!guest && <span className="block text-sm text-slate-600">{t('booking2.to_you', { amount: aed(b.deposit - b.commission) })}</span>}</dd></div><div><dt className="text-sm text-slate-600">{t('booking2.on_the_day')}</dt><dd>{aed(b.price - b.deposit)}</dd></div>
      {b.note && <div className="sm:col-span-2"><dt className="text-sm text-slate-600">{t('booking2.guest_note')}</dt><dd className="whitespace-pre-line">{b.note}</dd></div>}
      {b.contact && <div className="sm:col-span-2"><dt className="text-sm text-slate-600">{t('booking2.operator_contact')}</dt><dd>{b.contact.name}, <a className="text-teal-800 underline" href={`tel:${b.contact.phone}`}>{b.contact.phone}</a>. {b.contact.meetingPoint}</dd></div>}
    </dl>
      {['requested', 'accepted'].includes(b.status) && <p className="mt-5 rounded-lg bg-[#f1f6f5] p-3 font-medium" role="timer">{t(b.status === 'requested' ? (guest ? 'booking2.wait_operator' : 'booking2.wait_you_answer') : (guest ? 'booking2.wait_you_pay' : 'booking2.wait_guest_pay'), { time: timeLeftText(t, b.expiresAt, now) })}</p>}
      {b.status === 'rescheduling' && b.proposedAt && <p className="mt-5 rounded-lg bg-[#f1f6f5] p-3">{rich(t('booking2.new_date_offered', { date: when(b.proposedAt, loc) }), { b: c => <strong>{c}</strong> })}</p>}
      {b.status === 'cancelled' && <p className="mt-5">{t(b.cancelledBy === 'weather' ? 'booking2.cancelled_weather' : b.cancelledBy === 'guest' ? 'booking2.cancelled_guest' : 'booking2.cancelled_operator')}{b.refund !== null && ` ${t('booking2.refund_due', { amount: aed(b.refund) })}`}</p>}
      {open && now > 0 && <div className="mt-5 flex flex-wrap gap-3">
        {!guest && b.status === 'requested' && <><button disabled={busy} onClick={() => act({ action: 'accept' })} className="coastal-button disabled:opacity-50">{t('booking2.accept')}</button><button disabled={busy} onClick={() => act({ action: 'decline' })} className="coastal-button secondary disabled:opacity-50">{t('booking2.decline')}</button></>}
        {b.canPay && <button disabled={busy} onClick={pay} className="coastal-button disabled:opacity-50">{t('booking2.pay_deposit', { amount: aed(b.deposit) })}</button>}
        {guest && b.status === 'rescheduling' && <button disabled={busy} onClick={() => act({ action: 'acceptDate' })} className="coastal-button disabled:opacity-50">{t('booking2.accept_date')}</button>}
        {!(b.status === 'requested' && !guest) && !confirm && <button onClick={() => setConfirm(true)} className="coastal-button secondary">{b.status === 'rescheduling' ? t('booking2.no_date_works') : b.status === 'requested' ? t('booking2.withdraw') : t('booking2.cancel_booking')}</button>}
        {confirm && <div className="w-full rounded-lg border border-red-200 bg-red-50 p-4"><p>{['requested', 'accepted'].includes(b.status) ? t('booking2.nothing_owed') : cost}</p><div className="mt-3 flex gap-3"><button disabled={busy} onClick={() => act({ action: 'cancel' })} className="coastal-button disabled:opacity-50">{t('booking2.yes_cancel')}</button><button onClick={() => setConfirm(false)} className="coastal-button secondary">{t('booking2.keep')}</button></div></div>}
      </div>}
      {!guest && ['confirmed', 'rescheduling'].includes(b.status) && day}
      {open && <p className="mt-5 text-sm text-slate-600">{t('charter.cancellation')}</p>}
    </section>
    <section className={card}><h2 className="font-serif text-2xl">{t('booking2.messages')}</h2>
      <ul className="mt-4 space-y-3">{b.messages.map(m => <li key={m.id} className={`max-w-[85%] rounded-xl p-3 ${m.mine ? 'ms-auto bg-[#23675e] text-white' : 'bg-slate-100'}`}><p className="whitespace-pre-line break-words">{m.body}</p><p className="mt-1 text-xs">{new Date(m.at).toLocaleString(loc, { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p></li>)}</ul>
      {!closed ? <form className="mt-4" onSubmit={async e => { e.preventDefault(); if (await act({ action: 'message', body: text })) setText(''); }}><label className="text-sm">{t('booking2.message_to', { name: b.with ?? '' })}<textarea value={text} onChange={e => setText(e.target.value)} required maxLength={2000} rows={3} className={field} /></label>{!b.contact && guest && <p className="mt-1 text-sm text-slate-600">{t('booking2.contacts_hidden')}</p>}<button disabled={busy || !text.trim()} className="coastal-button mt-3 disabled:opacity-50">{t('booking2.send')}</button></form> : <p className="mt-3 text-slate-600">{t('booking2.closed')}</p>}
    </section>
    {(b.report || (guest && now > 0 && ['confirmed', 'completed'].includes(b.status) && Date.parse(b.startsAt) <= now && now - Date.parse(b.endsAt) <= 48 * 3600e3)) && <section className={card}><h2 className="font-serif text-2xl">{b.report ? t('booking2.problem_reported') : t('booking2.went_wrong')}</h2>
      {b.report ? <><p className="mt-3 whitespace-pre-line">{b.report.body}</p><p className="mt-3 font-medium">{b.report.outcome === null ? t('booking2.looking_into') : b.report.outcome === 'full' ? t('booking2.decision_full', { amount: aed(b.deposit) }) : b.report.outcome === 'half' ? t('booking2.decision_half', { amount: aed(b.refund ?? 0) }) : t('booking2.decision_none')}</p>{b.report.note && <p>{b.report.note}</p>}</>
        : <><p className="mt-1 text-slate-700">{t('booking2.report_intro')}</p><form className="mt-3" onSubmit={e => { e.preventDefault(); act({ action: 'report', body: new FormData(e.currentTarget).get('body') }); }}><label className="text-sm">{t('booking2.what_happened')}<textarea name="body" required minLength={10} maxLength={2000} rows={4} className={field} /></label><button disabled={busy} className="coastal-button secondary mt-3 disabled:opacity-50">{t('booking2.report')}</button></form></>}
    </section>}
    {b.status === 'completed' && <section className={card}><h2 className="font-serif text-2xl">{t('booking2.review')}</h2>
      {b.review ? <><p className="mt-3 font-medium">{t('booking2.out_of_5', { n: b.review.rating })}</p><p className="whitespace-pre-line">{b.review.body}</p>{b.review.reply && <p className="mt-3 border-s-2 border-teal-700 ps-3"><strong>{t('booking2.operator')}</strong> {b.review.reply}</p>}
        {!guest && !b.review.reply && <form className="mt-4" onSubmit={e => { e.preventDefault(); act({ action: 'reply', body: new FormData(e.currentTarget).get('body') }); }}><label className="text-sm">{t('booking2.your_reply')}<textarea name="body" required minLength={2} maxLength={1000} rows={3} className={field} /></label><button disabled={busy} className="coastal-button mt-3">{t('booking2.reply')}</button></form>}</>
      : guest ? <form className="mt-4" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act({ action: 'review', rating: Number(f.get('rating')), body: f.get('body') }); }}><fieldset><legend className="text-sm">{t('booking2.rating')}</legend><div className="mt-1 flex flex-wrap gap-4">{[5, 4, 3, 2, 1].map(n => <label key={n} className="flex items-center gap-1.5"><input type="radio" name="rating" value={n} required className="accent-[#23675e]" />{n}</label>)}</div></fieldset><label className="mt-3 block text-sm">{t('booking2.how_was_it')}<textarea name="body" required minLength={10} maxLength={2000} rows={4} className={field} /></label><button disabled={busy} className="coastal-button mt-3">{t('booking2.post_review')}</button></form> : <p className="mt-3 text-slate-600">{t('booking2.no_review')}</p>}
    </section>}
  </div></main>;
}
