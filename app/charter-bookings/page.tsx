'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';
import { STATUS_TEXT, type BookingStatus } from '@/lib/charter-bookings';
import { useT } from '@/components/I18nProvider';
import { intlLocale } from '@/lib/i18n/config';
import { bookingStatus, timeLeftText } from '@/lib/i18n/shop';

type Row = { id: string; ref: string; boat_name: string; trip_name: string; starts_at: string; guests: number; status: BookingStatus; expires_at: string | null; role: 'guest' | 'operator' };
export default function Bookings() {
  const { t, dir, locale } = useT();
  const [rows, setRows] = useState<Row[] | null>(null), [message, setMessage] = useState(t('booking2.loading')), [now, setNow] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => { const r = await fetch('/api/charter-bookings', { headers: await getAuthHeaders() }), d = await r.json(); if (!live) return; if (r.ok) { setRows(d.bookings); setNow(Date.now()); setMessage(d.bookings.length ? '' : t('booking2.none')); } else setMessage(r.status === 401 ? 'out' : d.error); })().catch(() => live && setMessage(t('booking2.unavailable')));
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => { live = false; clearInterval(timer); };
  }, [t]);
  const group = (role: Row['role'], title: string) => { const list = rows?.filter(r => r.role === role) ?? []; return list.length > 0 && <section className="mt-8"><h2 className="font-serif text-2xl">{title}</h2><ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">{list.map(b => <li key={b.id}><Link href={`/charter-bookings/${b.id}`} className="flex flex-wrap justify-between gap-2 p-5 hover:bg-slate-50"><span><strong>{b.boat_name}</strong>, {b.trip_name}<span className="block text-sm text-slate-600">{new Date(b.starts_at).toLocaleString(intlLocale(locale), { timeZone: 'Asia/Dubai', dateStyle: 'medium', timeStyle: 'short' })} · {t(b.guests === 1 ? 'booking2.guests_one' : 'booking2.guests_many', { n: b.guests })} · {b.ref}</span></span><span className="text-sm font-medium text-teal-800">{bookingStatus(t, b.status, STATUS_TEXT[b.status])}{now > 0 && ['requested', 'accepted'].includes(b.status) && <span className="block text-end font-normal text-slate-700">{timeLeftText(t, b.expires_at, now)}</span>}</span></Link></li>)}</ul></section>; };
  return <main dir={dir} className="min-h-screen bg-slate-50 px-5 pb-16 pt-28 text-slate-900"><div className="mx-auto max-w-3xl"><h1 className="font-serif text-4xl">{t('booking2.title')}</h1>
    {message && <p role="status" className="mt-6">{message === 'out' ? <Link href="/login?next=/charter-bookings" className="text-teal-800 underline">{t('booking2.sign_in_list')}</Link> : message}</p>}
    {group('operator', t('booking2.on_your_boats'))}{group('guest', t('booking2.your_trips'))}
  </div></main>;
}
