/* eslint-disable @next/next/no-img-element */
'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { by, useListTools } from '@/components/admin/ListTools';
import { getAuthHeaders } from '@/lib/supabase';
import { BOAT_DOCUMENTS, DOCUMENTS, type Doc, type DocKind } from '@/lib/charter-portal';

type Boat = { id: string; slug: string; name: string; location: string; emirate: string; description: string; status: string; photo_urls: string[] | null; deposit_percent: number };
type Operator = { user_id: string; business_name: string; contact_name: string; phone: string; trade_licence_no: string; status: string; review_note: string | null; documents: (Doc & { url: string | null })[]; boats: Boat[] };
type Review = { id: string; charter_id: string; rating: number; body: string; hidden: boolean };
type Report = { id: string; body: string; outcome: string | null; note: string | null; charter_bookings: { ref: string; boat_name: string; trip_name: string; starts_at: string; deposit_fils: number } };
type Decide = (kind: 'operator' | 'boat' | 'review' | 'report' | 'document', id: string, status: string, note: string) => Promise<void>;

const NONE: Operator[] = [];
export default function AdminCharters() {
  const [list, setList] = useState<Operator[] | null>(null), [reviews, setReviews] = useState<Review[]>([]), [reports, setReports] = useState<Report[]>([]), [message, setMessage] = useState('Loading…'), [busy, setBusy] = useState(false);
  const { list: shown, tools } = useListTools(list ?? NONE, { noun: 'businesses', text: o => `${o.business_name} ${o.contact_name} ${o.phone} ${o.trade_licence_no} ${o.boats.map(b => `${b.name} ${b.location}`).join(' ')}`, filters: { Status: { Waiting: o => o.status === 'submitted' || o.boats.some(b => b.status === 'submitted'), Approved: o => o.status === 'approved', 'Changes asked': o => o.status === 'rejected', Suspended: o => o.status === 'suspended' } }, sorts: { 'Waiting first': by(o => (o.status === 'submitted' || o.documents.some(d => d.status === 'pending') || o.boats.some(b => b.status === 'submitted') ? 0 : 1)), 'Name A to Z': by(o => o.business_name), 'Most boats': by(o => o.boats.length, true) } });
  const load = useCallback(async () => {
    const r = await fetch('/api/admin/charters', { headers: await getAuthHeaders() }), d = await r.json();
    if (r.ok) { setList(d.operators); setReviews(d.reviews); setReports(d.reports); setMessage(d.operators.length ? '' : 'No charter business has applied yet.'); } else setMessage(r.status === 401 ? 'Sign in required.' : d.error);
  }, []);
  useEffect(() => { load().catch(() => setMessage('Charters are unavailable.')); }, [load]);
  const decide: Decide = async (kind, id, status, note) => {
    setBusy(true); setMessage('');
    try { const r = await fetch('/api/admin/charters', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ kind, id, status, note }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); await load(); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Could not save.'); }
    setBusy(false);
  };
  return <main className="min-h-screen bg-slate-50 px-5 pb-16 pt-28 text-slate-900"><div className="mx-auto max-w-4xl">
    <Link href="/admin" className="text-sm text-teal-800 underline">Admin</Link><h1 className="mt-2 font-serif text-4xl">Charters</h1><p className="mt-2 text-slate-700">Check each document against the business before approving. Document links work for five minutes; reload for new ones.</p>
    {message && <p role="status" className="mt-6">{message}</p>}
    {reports.length > 0 && <section className="mt-8"><h2 className="font-serif text-2xl">Reported problems</h2>{reports.map(r => <article key={r.id} className="mt-3 rounded-2xl border border-slate-200 bg-white p-5"><p className="font-semibold">{r.charter_bookings.ref}: {r.charter_bookings.boat_name}, {r.charter_bookings.trip_name}</p><p className="text-sm text-slate-600">{new Date(r.charter_bookings.starts_at).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', dateStyle: 'medium', timeStyle: 'short' })} · deposit AED {(r.charter_bookings.deposit_fils / 100).toLocaleString('en-AE')}</p><p className="mt-2 whitespace-pre-line">{r.body}</p>{r.outcome ? <p className="mt-2 font-medium capitalize">Decided: {r.outcome} refund. {r.note}</p> : <ReviewForm busy={busy} options={[['full', 'Full refund'], ['half', 'Half refund'], ['none', 'No refund']]} go={(s, n) => decide('report', r.id, s, n)} />}</article>)}</section>}
    {list && list.length > 0 && tools}
    {shown.map(o => <article key={o.user_id} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap justify-between gap-2"><h2 className="font-serif text-2xl">{o.business_name}</h2><span className="text-sm font-medium capitalize text-teal-800">{o.status}</span></div>
      <p className="text-sm text-slate-600">Licence {o.trade_licence_no} · {o.contact_name} · {o.phone}</p>
      <DocList kinds={['trade_licence']} docs={o.documents.filter(d => !d.charter_id)} busy={busy} decide={decide} />
      <ReviewForm busy={busy} options={o.status === 'submitted' ? [['approved', 'Approve business'], ['rejected', 'Ask for changes']] : o.status === 'approved' ? [['suspended', 'Suspend']] : o.status === 'suspended' ? [['approved', 'Lift suspension']] : []} go={(s, n) => decide('operator', o.user_id, s, n)} />
      {o.boats.map(b => <section key={b.id} className="mt-5 border-t border-slate-200 pt-5"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{b.name}</h3><span className="text-sm capitalize text-slate-600">{b.status}</span></div><p className="text-sm text-slate-600">{b.location}, {b.emirate} · {b.deposit_percent}% deposit</p><p className="mt-2 whitespace-pre-line text-sm">{b.description}</p>
        <DocList kinds={Object.keys(BOAT_DOCUMENTS) as DocKind[]} docs={o.documents.filter(d => d.charter_id === b.id)} busy={busy} decide={decide} />
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">{b.photo_urls?.map(u => <img key={u} src={u} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />)}</div>
        <ReviewForm busy={busy} options={b.status === 'submitted' ? [['published', 'Put live'], ['rejected', 'Ask for changes']] : ['published', 'paused'].includes(b.status) ? [['rejected', 'Take down']] : []} go={(s, n) => decide('boat', b.id, s, n)} /></section>)}
    </article>)}
    {reviews.length > 0 && <section className="mt-10"><h2 className="font-serif text-2xl">Latest reviews</h2><ul className="mt-3 divide-y divide-slate-200">{reviews.map(r => <li key={r.id} className="flex justify-between gap-4 py-3 text-sm"><span>{r.rating}/5 {r.body}</span><button type="button" disabled={busy} onClick={() => decide('review', r.id, r.hidden ? 'shown' : 'hidden', '')} className="shrink-0 text-teal-800 underline">{r.hidden ? 'Show' : 'Hide'}</button></li>)}</ul></section>}
  </div></main>;
}
function DocList({ kinds, docs, busy, decide }: { kinds: DocKind[]; docs: (Doc & { url: string | null })[]; busy: boolean; decide: Decide }) {
  return <ul className="mt-3 space-y-2 text-sm">{kinds.map(k => { const mine = docs.filter(d => d.kind === k); return <li key={k}><strong className="font-semibold">{DOCUMENTS[k]}</strong>{!mine.length && <span className="text-red-700"> missing</span>}{mine.map(d => <div key={d.id} className="mt-1">{d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-teal-800 underline">Open</a> : 'File unavailable'} · expires {d.expires_on} · {d.status}{d.note && `: ${d.note}`}{d.status === 'pending' && <ReviewForm busy={busy} options={[['approved', 'Approve document'], ['rejected', 'Refuse']]} go={(s, n) => decide('document', d.id, s, n)} />}</div>)}</li>; })}</ul>;
}
function ReviewForm({ options, go, busy }: { options: string[][]; go: (status: string, note: string) => void; busy: boolean }) {
  const [note, setNote] = useState('');
  if (!options.length) return null;
  return <div className="mt-4"><label className="block text-sm">Note<input value={note} maxLength={500} onChange={e => setNote(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5" /></label><div className="mt-3 flex flex-wrap gap-3">{options.map(([s, l], i) => <button key={s} type="button" disabled={busy} onClick={() => go(s, note)} className={`coastal-button disabled:opacity-50 ${i ? 'secondary' : ''}`}>{l}</button>)}</div></div>;
}
