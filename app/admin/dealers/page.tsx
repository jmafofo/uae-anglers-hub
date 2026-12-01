'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { by, useListTools } from '@/components/admin/ListTools';
import { getAuthHeaders } from '@/lib/supabase';
import { GOODS_LABEL, type Licence } from '@/lib/dealer-licence';

type Row = Licence & { user_id: string; created_at: string; url: string | null; profiles: { display_name: string | null; username: string | null } | null };
type Dealer = { id: string; shop_name: string | null; display_name: string | null; username: string | null; verified_retailer: boolean | null };
const NONE: Row[] = [];
const label = (g: string) => GOODS_LABEL[g as keyof typeof GOODS_LABEL] ?? g;
const LABELS = { pending: 'Waiting', approved: 'Approved', rejected: 'Refused' };
export default function AdminDealers() {
  const [rows, setRows] = useState<Row[] | null>(null), [dealers, setDealers] = useState<Dealer[]>([]), [message, setMessage] = useState('Loading…'), [signedOut, setSignedOut] = useState(false), [version, setVersion] = useState(0);
  const [today] = useState(() => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10));
  const { list, tools } = useListTools(rows ?? NONE, { noun: 'licences', text: l => `${l.business_name} ${l.licence_no} ${l.activities} ${l.profiles?.display_name ?? ''} ${l.profiles?.username ?? ''}`, filters: { Status: { Waiting: l => l.status === 'pending', Approved: l => l.status === 'approved', Refused: l => l.status === 'rejected', Expired: l => l.expires_on < today } }, sorts: { 'Waiting first': by(l => (l.status === 'pending' ? 0 : 1)), 'Expiring soonest': by(l => l.expires_on), 'Newest first': by(l => l.created_at, true), 'Name A to Z': by(l => l.business_name) } });
  useEffect(() => {
    let live = true;
    (async () => { const r = await fetch('/api/admin/dealers', { headers: await getAuthHeaders() }), d = await r.json(); if (!live) return; if (r.ok) { setRows(d.licences); setDealers(d.dealers); setMessage(d.licences.length ? '' : 'No dealer has sent a licence yet.'); } else { setSignedOut(r.status === 401); setMessage(r.status === 401 ? 'Sign in required' : d.error); } })().catch(() => live && setMessage('Dealers are unavailable'));
    return () => { live = false; };
  }, [version]);
  const unlicensed = dealers.filter(d => !rows?.some(l => l.user_id === d.id && l.status === 'approved' && l.expires_on >= today));
  return <div className="min-h-screen bg-slate-50 px-5 pb-16 text-slate-900"><div className="mx-auto max-w-3xl">
    <h1 className="font-serif text-4xl">Dealers</h1><p className="mt-2 text-slate-700">Approve only the goods the licence covers. A dealer cannot show anything else. Links work for five minutes; reload for new ones.</p>
    {message && <p className="mt-6" role="status">{message} {signedOut && <Link href="/login?next=/admin/dealers" className="font-medium text-teal-800 underline">Sign in</Link>}</p>}
    {unlicensed.length > 0 && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Paying without a current licence, so their goods are hidden: {unlicensed.map(d => d.shop_name || d.display_name || d.username).join(', ')}</p>}
    {rows && rows.length > 0 && tools}
    <ul className="space-y-4">{list.map(l => <Card key={`${l.id}-${l.status}`} l={l} today={today} done={() => setVersion(v => v + 1)} />)}</ul>
  </div></div>;
}
function Card({ l, today, done }: { l: Row; today: string; done: () => void }) {
  const [covered, setCovered] = useState<string[]>([]), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save(goods: string[]) {
    setBusy(true); setError('');
    try { const r = await fetch('/api/admin/dealers', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ id: l.id, covered: goods, note }) }), d = await r.json(); if (!r.ok) throw new Error(d.error); done(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save'); setBusy(false); }
  }
  return <li className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{l.business_name}</h2><span className="text-sm font-medium text-teal-800">{LABELS[l.status]}</span></div>
    <p className="mt-1 text-sm text-slate-700">Licence {l.licence_no} · <span className={l.expires_on < today ? 'font-medium text-red-700' : ''}>expires {l.expires_on}</span> · {l.profiles?.display_name || l.profiles?.username || 'Member'}</p>
    <p className="mt-2 text-sm"><strong className="font-semibold">Activities:</strong> {l.activities}</p><p className="mt-1 text-sm"><strong className="font-semibold">Wants to show:</strong> {l.requested.map(label).join(', ')}{l.status === 'approved' && <> · <strong className="font-semibold">Approved:</strong> {l.covered.map(label).join(', ')}</>}</p>
    {l.url ? <a href={l.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-teal-800 underline">Open the licence</a> : <p className="mt-2 text-sm text-red-700">The file could not be opened.</p>}{l.note && <p className="mt-2 text-sm">{l.note}</p>}
    {l.status === 'pending' && <div className="mt-4 border-t border-slate-200 pt-4 text-sm"><fieldset><legend className="font-medium">The licence covers</legend><div className="mt-2 flex flex-wrap gap-4">{l.requested.map(g => <label key={g} className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[#23675e]" checked={covered.includes(g)} onChange={e => setCovered(c => e.target.checked ? [...c, g] : c.filter(x => x !== g))} />{label(g)}</label>)}</div></fieldset>
      <label className="mt-3 block">Note to the dealer<input value={note} maxLength={500} onChange={e => setNote(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5" /></label>
      <div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={busy || !covered.length} onClick={() => save(covered)} className="coastal-button disabled:opacity-50">Approve for these goods</button><button type="button" disabled={busy || note.trim().length < 5} onClick={() => save([])} className="coastal-button secondary disabled:opacity-50">Refuse</button></div></div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}</li>;
}
