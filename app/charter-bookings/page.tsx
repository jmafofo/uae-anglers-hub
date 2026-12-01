'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';
import { STATUS_TEXT, timeLeft, type BookingStatus } from '@/lib/charter-bookings';

type Row = { id: string; ref: string; boat_name: string; trip_name: string; starts_at: string; guests: number; status: BookingStatus; expires_at: string | null; role: 'guest' | 'operator' };
export default function Bookings() {
  const [rows, setRows] = useState<Row[] | null>(null), [message, setMessage] = useState('Loading…'), [now, setNow] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => { const r = await fetch('/api/charter-bookings', { headers: await getAuthHeaders() }), d = await r.json(); if (!live) return; if (r.ok) { setRows(d.bookings); setNow(Date.now()); setMessage(d.bookings.length ? '' : 'No charter bookings yet.'); } else setMessage(r.status === 401 ? 'out' : d.error); })().catch(() => live && setMessage('Bookings are unavailable.'));
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => { live = false; clearInterval(t); };
  }, []);
  const group = (role: Row['role'], title: string) => { const list = rows?.filter(r => r.role === role) ?? []; return list.length > 0 && <section className="mt-8"><h2 className="font-serif text-2xl">{title}</h2><ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">{list.map(b => <li key={b.id}><Link href={`/charter-bookings/${b.id}`} className="flex flex-wrap justify-between gap-2 p-5 hover:bg-slate-50"><span><strong>{b.boat_name}</strong>, {b.trip_name}<span className="block text-sm text-slate-600">{new Date(b.starts_at).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', dateStyle: 'medium', timeStyle: 'short' })} · {b.guests} {b.guests === 1 ? 'guest' : 'guests'} · {b.ref}</span></span><span className="text-sm font-medium text-teal-800">{STATUS_TEXT[b.status]}{now > 0 && ['requested', 'accepted'].includes(b.status) && <span className="block text-right font-normal text-slate-700">{timeLeft(b.expires_at, now)}</span>}</span></Link></li>)}</ul></section>; };
  return <main className="min-h-screen bg-slate-50 px-5 pb-16 pt-28 text-slate-900"><div className="mx-auto max-w-3xl"><h1 className="font-serif text-4xl">Charter bookings</h1>
    {message && <p role="status" className="mt-6">{message === 'out' ? <Link href="/login?next=/charter-bookings" className="text-teal-800 underline">Sign in to see your bookings</Link> : message}</p>}
    {group('operator', 'Bookings on your boats')}{group('guest', 'Your trips')}
  </div></main>;
}
