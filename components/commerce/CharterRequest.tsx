'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getAuthHeaders, getSupabase } from '@/lib/supabase';
import { depositSplit } from '@/lib/charter-portal';
import { useT } from '@/components/I18nProvider';

type Trip = { id: string; name: string; hours: number; start_time: string; price_fils: number; max_guests: number };
type Avail = { open: boolean; blocked: { starts_on: string; ends_on: string }[]; taken: { from: string; to: string }[] };
const aed = (f: number) => `AED ${(f / 100).toLocaleString('en-AE')}`;

export default function CharterRequest({ slug, trips, depositPercent, instant }: { slug: string; trips: Trip[]; depositPercent: number; instant: boolean }) {
  const router = useRouter();
  const { t } = useT();
  const [avail, setAvail] = useState<Avail | null>(null), [tripId, setTripId] = useState(trips[0]?.id ?? ''), [date, setDate] = useState(''), [guests, setGuests] = useState(2), [note, setNote] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [signedIn, setSignedIn] = useState(true), [key, setKey] = useState('');
  useEffect(() => {
    let live = true;
    fetch(`/api/charters/${encodeURIComponent(slug)}/availability`).then(r => r.ok ? r.json() : null).then(d => live && setAvail(d)).catch(() => {});
    getSupabase().auth.getSession().then(({ data }) => live && setSignedIn(!!data.session));
    return () => { live = false; };
  }, [slug]);
  if (!avail?.open || !trips.length) return null;
  const trip = trips.find(x => x.id === tripId) ?? trips[0], split = depositSplit(trip.price_fils, depositPercent);
  const from = date ? Date.parse(`${date}T${trip.start_time.slice(0, 5)}:00+04:00`) : 0, to = from + Number(trip.hours) * 3600e3;
  const busyDay = !!date && (avail.blocked.some(b => b.starts_on <= new Date(to - 1000 + 4 * 3600e3).toISOString().slice(0, 10) && b.ends_on >= date) || avail.taken.some(x => Date.parse(x.from) < to && Date.parse(x.to) > from));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    // The same key on a retry means one request, not two. A changed form is a new request.
    const id = key || crypto.randomUUID(); setKey(id);
    try {
      const r = await fetch('/api/charter-bookings', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ tripId: trip.id, date, guests, note, key: id }) }), d = await r.json();
      if (!r.ok) throw new Error(d.error);
      router.push(`/charter-bookings/${d.id}`);
    } catch (x) { setError(x instanceof Error && x.message ? x.message : t('booking.try_again')); setBusy(false); }
  }
  const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 text-slate-900 [color-scheme:light]';
  return <section className="mb-6 rounded-xl bg-[#f1f6f5] p-6" aria-label={t('booking.aria')}><h2 className="font-serif text-2xl text-[#15313f]">{instant ? t('booking.book_boat') : t('booking.request_date')}</h2>
    {!signedIn ? <p className="mt-3"><Link href={`/login?next=/charters/${slug}`} className="coastal-button">{t('booking.sign_in')}</Link></p> :
    <form onSubmit={submit} onChange={() => setKey('')} className="mt-4 grid gap-4 sm:grid-cols-3">
      <label className="text-sm">{t('charter.trip')}<select value={trip.id} onChange={e => { setTripId(e.target.value); setGuests(1); }} className={field}>{trips.map(x => <option key={x.id} value={x.id}>{x.name}, {aed(x.price_fils)}</option>)}</select></label>
      <label className="text-sm">{t('booking.date')}<input type="date" required value={date} min={new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10)} max={new Date(Date.now() + 80 * 864e5).toISOString().slice(0, 10)} onChange={e => setDate(e.target.value)} className={field} /></label>
      <label className="text-sm">{t('booking.guests')}<select value={guests} onChange={e => setGuests(Number(e.target.value))} className={field}>{Array.from({ length: trip.max_guests }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select></label>
      <label className="text-sm sm:col-span-3">{t('booking.note')}<textarea value={note} maxLength={1000} rows={2} onChange={e => setNote(e.target.value)} className={field} /></label>
      {busyDay && <p role="alert" className="text-sm font-medium text-red-700 sm:col-span-3">{t('booking.not_free')}</p>}
      <p className="text-sm text-slate-700 sm:col-span-3">{instant ? t('charter.deposit', { amount: aed(split.deposit) }) : t('booking.deposit_on_accept', { amount: aed(split.deposit) })}{split.onTheDay > 0 && `, ${t('booking.to_operator', { amount: aed(split.onTheDay) })}`}. {instant ? '' : `${t('booking.24h')} `}{t('charter.cancellation')}</p>
      <div className="sm:col-span-3"><button disabled={busy || busyDay || !date} className="coastal-button disabled:opacity-50">{busy ? t('booking.sending') : instant ? t('booking.book_now') : t('booking.send')}</button></div>
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-3">{error}</p>}
    </form>}
  </section>;
}
