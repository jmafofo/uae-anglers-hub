'use client';
import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/supabase';

type Order = { id: string; order_number: string; title: string; kind: string; status: string; hold_status: string; frozen: boolean; total_fils: number; commission_fils: number; paid_at: string; carrier: string | null; tracking_number: string | null; carrier_delivered_at: string | null; release_at: string | null; last_payout_error: string | null; commerce_disputes: { id: string; source: string; reason: string; status: string }[] };
const aed = (f: number) => `AED ${(f / 100).toLocaleString('en-AE')}`;
const when = (d: string) => new Date(d).toLocaleString('en-AE', { timeZone: 'Asia/Dubai', dateStyle: 'medium', timeStyle: 'short' });
const days = (d: string) => Math.floor((Date.now() - Date.parse(d)) / 864e5);
const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 text-slate-900 [color-scheme:light]';

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => {
      const r = await fetch('/api/commerce/review', { headers: await getAuthHeaders() });
      const d = await r.json();
      if (live) { if (r.ok) setOrders(d.orders); else setError(d.error); }
    })().catch(() => live && setError('Orders are unavailable'));
    return () => { live = false; };
  }, [version]);
  return <main className="min-h-screen bg-slate-50 px-5 pb-16 pt-28 text-slate-900"><div className="mx-auto max-w-4xl">
    <h1 className="font-serif text-4xl">Held payments</h1>
    <p className="mt-2 text-slate-600">Reported problems come first. Nothing is paid out while an order is frozen.</p>
    {error && <p role="alert" className="mt-5 text-red-700">{error}</p>}
    {orders?.length === 0 && <p className="mt-8">No payments are being held.</p>}
    <ul className="mt-6 space-y-4">{orders?.map(o => <OrderCard key={o.id} order={o} done={() => setVersion(v => v + 1)} />)}</ul>
  </div></main>;
}
function OrderCard({ order: o, done }: { order: Order; done: () => void }) {
  const [note, setNote] = useState(''), [at, setAt] = useState(''), [confirm, setConfirm] = useState<'release' | 'refund' | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const open = o.commerce_disputes.filter(d => d.status === 'open');
  async function send(body: object) {
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/commerce/review', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ orderId: o.id, ...body }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error); done();
    } catch (e) { setError(e instanceof Error ? e.message : 'Update failed'); } finally { setBusy(false); setConfirm(null); }
  }
  return <li className={`rounded-2xl border bg-white p-6 ${o.frozen ? 'border-red-300' : 'border-slate-200'}`}>
    <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{o.title} <span className="font-normal text-slate-600">{o.order_number}</span></h2><strong>{aed(o.total_fils)}</strong></div>
    <p className="mt-1 text-sm text-slate-600">Seller receives {aed(o.total_fils - o.commission_fils)} less Stripe’s card fee · commission {aed(o.commission_fils)} · {o.status.replaceAll('_', ' ')} · payment {o.frozen ? 'frozen' : o.hold_status} · day {days(o.paid_at)}</p>
    {days(o.paid_at) >= 60 && <p className="mt-2 text-sm font-semibold text-red-700">Held {days(o.paid_at)} days. Settle before day 90.</p>}
    {o.tracking_number && <p className="mt-2 text-sm">{o.carrier} · {o.tracking_number}</p>}
    {o.release_at && !o.frozen && <p className="mt-2 text-sm">Releases {when(o.release_at)}</p>}
    {o.last_payout_error && <p className="mt-2 text-sm text-red-700">Last attempt: {o.last_payout_error}</p>}
    {open.map(d => <p key={d.id} className="mt-3 whitespace-pre-wrap rounded-lg bg-red-50 p-3 text-sm text-red-900"><strong>{d.source === 'card' ? 'Card issuer' : 'Buyer'}:</strong> {d.reason}</p>)}
    {o.kind === 'gear' && o.status === 'shipped' && !o.frozen && <div className="mt-4 flex flex-wrap items-end gap-3"><label className="text-sm">Carrier shows delivered at<input type="datetime-local" value={at} onChange={e => setAt(e.target.value)} className={field} /></label><button type="button" disabled={busy || !at} onClick={() => send({ action: 'carrier_delivered', deliveredAt: new Date(at).toISOString() })} className="coastal-button secondary disabled:opacity-50">Start 7-day release</button></div>}
    {(o.hold_status === 'held' || (o.hold_status === 'releasing' && (o.frozen || o.last_payout_error))) && !open.some(d => d.source === 'card') && <div className="mt-4">
      <label className="block text-sm">Reason for your decision<textarea value={note} onChange={e => setNote(e.target.value)} rows={2} className={field} /></label>
      {confirm ? <div key="confirm" className="mt-3 flex flex-wrap items-center gap-3"><span className="text-sm font-semibold">{confirm === 'refund' ? `Refund ${aed(o.total_fils)} to the buyer?` : `Pay the seller ${aed(o.total_fils - o.commission_fils)} less the card fee?`} This can’t be undone.</span><button key="yes" type="button" disabled={busy} onClick={() => send({ action: 'decide', decision: confirm, note })} className="coastal-button">Yes, {confirm}</button><button type="button" onClick={() => setConfirm(null)} className="coastal-button secondary">Cancel</button></div>
        : <div className="mt-3 flex gap-3"><button type="button" disabled={note.trim().length < 3} onClick={() => setConfirm('release')} className="coastal-button disabled:opacity-50">Pay seller</button><button type="button" disabled={note.trim().length < 3} onClick={() => setConfirm('refund')} className="coastal-button secondary disabled:opacity-50">Refund buyer</button></div>}
    </div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
  </li>;
}
