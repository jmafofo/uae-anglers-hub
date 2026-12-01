'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { by, useListTools } from '@/components/admin/ListTools';
import { getAuthHeaders } from '@/lib/supabase';

type Dealer = { id: string; username: string | null; display_name: string | null; shop_name: string | null; emirate: string | null; verified_retailer: boolean | null; lastReview: { verified: boolean; licence_number: string | null; note: string | null; created_at: string } | null };
const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 text-slate-900 [color-scheme:light]';

const NONE: Dealer[] = [];
export default function AdminDealers() {
  const [dealers, setDealers] = useState<Dealer[] | null>(null);
  const [message, setMessage] = useState('Loading dealers…');
  const [signedOut, setSignedOut] = useState(false);
  const [version, setVersion] = useState(0);
  const { list, tools } = useListTools(dealers ?? NONE, { noun: 'dealers', text: d => `${d.shop_name ?? ''} ${d.display_name ?? ''} ${d.username ?? ''} ${d.emirate ?? ''}`, filters: { Status: { 'Not verified': d => !d.verified_retailer, Verified: d => !!d.verified_retailer } }, sorts: { 'Not verified first': by(d => (d.verified_retailer ? 1 : 0)), 'Name A to Z': by(d => d.shop_name || d.display_name || d.username), Emirate: by(d => d.emirate), 'Last decision': by(d => d.lastReview?.created_at, true) } });
  useEffect(() => {
    let live = true;
    (async () => {
      const r = await fetch('/api/admin/dealers', { headers: await getAuthHeaders() });
      const d = await r.json();
      if (!live) return;
      if (r.ok) { setDealers(d.dealers); setMessage(d.dealers.length ? '' : 'No Business dealers yet.'); }
      else { setSignedOut(r.status === 401); setMessage(r.status === 401 ? 'Sign in required' : d.error); }
    })().catch(() => live && setMessage('Dealers are unavailable'));
    return () => { live = false; };
  }, [version]);
  return <main className="min-h-screen bg-slate-50 px-5 pb-16 pt-28 text-slate-900"><div className="mx-auto max-w-3xl">
    <h1 className="font-serif text-4xl">Dealer verification</h1>
    <p className="mt-2 text-slate-700">Check the trade licence before giving a shop the Verified badge.</p>
    {message && <p className="mt-8" role="status">{message} {signedOut && <Link href="/login" className="font-medium text-teal-800 underline">Sign in</Link>}</p>}
    {dealers && dealers.length > 0 && tools}
    <ul className="mt-6 space-y-4">{list.map(d => <DealerCard key={`${d.id}-${d.lastReview?.created_at}`} dealer={d} done={() => setVersion(v => v + 1)} />)}</ul>
  </div></main>;
}
function DealerCard({ dealer: d, done }: { dealer: Dealer; done: () => void }) {
  const [licence, setLicence] = useState(d.lastReview?.licence_number ?? ''), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save(verified: boolean) {
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/admin/dealers', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ userId: d.id, verified, licence, note }) });
      const b = await r.json(); if (!r.ok) throw new Error(b.error); done();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save'); setBusy(false); }
  }
  return <li className="rounded-2xl border border-slate-200 bg-white p-6">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-semibold">{d.shop_name || d.display_name || d.username || 'Unnamed dealer'}</h2><span className={`text-sm font-medium ${d.verified_retailer ? 'text-teal-800' : 'text-slate-600'}`}>{d.verified_retailer ? 'Verified' : 'Not verified'}</span></div>
    <p className="text-sm text-slate-600">{[d.username && `@${d.username}`, d.emirate].filter(Boolean).join(' · ')}</p>
    {d.lastReview && <p className="mt-2 text-sm text-slate-600">Last decision {new Date(d.lastReview.created_at).toLocaleDateString('en-AE', { timeZone: 'Asia/Dubai' })}{d.lastReview.note && `: ${d.lastReview.note}`}</p>}
    <label className="mt-4 block text-sm">Trade licence number<input value={licence} maxLength={60} onChange={e => setLicence(e.target.value)} className={field} /></label>
    <label className="mt-3 block text-sm">Note (private)<input value={note} maxLength={1000} onChange={e => setNote(e.target.value)} className={field} /></label>
    <div className="mt-4 flex gap-3"><button key="v" type="button" disabled={busy || licence.trim().length < 3} onClick={() => save(true)} className="coastal-button disabled:opacity-50">{d.verified_retailer ? 'Update licence' : 'Verify shop'}</button>{d.verified_retailer && <button key="r" type="button" disabled={busy} onClick={() => save(false)} className="coastal-button secondary disabled:opacity-50">Remove badge</button>}</div>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
  </li>;
}
