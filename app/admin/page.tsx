'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, CircleAlert } from 'lucide-react';
import { by, control, useListTools } from '@/components/admin/ListTools';
import { getAuthHeaders } from '@/lib/supabase';
import type { Attention, Member, Setup } from '@/lib/admin-overview';

type Paid = { kind: string; who: string; detail: string; amount: number | null; at: string };
type Data = { stats: { total: number; today: number; week: number; month: number; unconfirmed: number; active: number }; visits: { today: number | null; week: number | null }; members: Member[]; plans: { business: number; ocean: number }; paid: Paid[]; paidComplete: boolean; setup: Setup[]; attention: Attention[] };
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', year: 'numeric' }) : 'Never');
const PLAN = { business: 'Business', ocean_sentinel: 'Ocean Sentinel', free: 'Free' };
const n = (v: number | null) => (v === null ? 'Unknown' : v.toLocaleString('en-AE'));
const panel = 'rounded-2xl border border-slate-200 bg-white';

export default function AdminHome() {
  const [data, setData] = useState<Data | null>(null);
  const [message, setMessage] = useState('Loading…');
  const [signedOut, setSignedOut] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => {
      const r = await fetch('/api/admin/overview', { headers: await getAuthHeaders() });
      const d = await r.json();
      if (!live) return;
      if (r.ok) { setData(d); setMessage(''); } else { setData(null); setSignedOut(r.status === 401); setMessage(r.status === 401 ? 'Sign in required' : d.error); }
    })().catch(() => live && setMessage('The overview could not be loaded.'));
    return () => { live = false; };
  }, [version]);
  return <div data-admin className="min-h-screen bg-[#f5f8f7] px-4 pb-20 pt-24 text-slate-900 sm:px-6"><div className="mx-auto max-w-6xl">
    <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="font-serif text-4xl tracking-tight">Admin</h1>{data && <button type="button" onClick={() => setVersion(v => v + 1)} className="coastal-button secondary !min-h-11 !py-2">Refresh</button>}</div>
    {message && <p className="mt-8" role="status">{message} {signedOut && <Link href="/login?next=/admin" className="font-medium text-teal-800 underline">Sign in</Link>}</p>}
    {data && <Overview data={data} />}
  </div></div>;
}

function Overview({ data }: { data: Data }) {
  const s = data.stats;
  return <>
    <section aria-labelledby="attention" className="mt-8"><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 id="attention" className="font-serif text-2xl">Needs your attention</h2><Link href="/admin/issues" className="font-medium text-teal-800 underline">Sort and address all issues</Link></div>
      {data.attention.length === 0 ? <p className={`${panel} mt-4 flex items-center gap-3 p-5`}><CheckCircle2 className="text-teal-800" aria-hidden="true" />Nothing is waiting for you.</p>
        : <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.attention.map(a => { const body = <><span className={`font-serif text-3xl ${a.count === null ? 'text-red-700' : 'text-[#15313f]'}`}>{a.count ?? '?'}</span><span className="min-w-0 flex-1 text-sm font-medium">{a.label}{a.count === null && <span className="block font-normal text-red-700">Could not be checked</span>}</span></>;
          return <li key={a.key}>{a.href ? <a href={a.href} className={`${panel} flex h-full items-center gap-4 p-5 hover:border-teal-700`}>{body}<ArrowRight size={18} className="shrink-0 text-teal-800" aria-hidden="true" /></a> : <div className={`${panel} flex h-full items-center gap-4 p-5`}>{body}</div>}</li>; })}</ul>}
    </section>

    <section aria-labelledby="growth" className="mt-10"><h2 id="growth" className="font-serif text-2xl">Sign-ups and visits</h2>
      <dl className={`${panel} mt-4 grid grid-cols-2 gap-px overflow-hidden bg-slate-200 sm:grid-cols-4`}>{([['Members', s.total], ['Joined today', s.today], ['Joined in 7 days', s.week], ['Joined in 30 days', s.month], ['Signed in, 30 days', s.active], ['Email not confirmed', s.unconfirmed], ['Visitors today', data.visits.today], ['Daily visitors, 7 days', data.visits.week]] as [string, number | null][]).map(([label, v]) => <div key={label} className="bg-white p-5"><dt className="text-sm text-slate-600">{label}</dt><dd className="mt-1 font-serif text-3xl text-[#15313f]">{n(v)}</dd></div>)}</dl>
      <p className="mt-2 text-sm text-slate-600">Daily visitors adds up each day’s visitors, so someone who returns on three days counts three times.</p>
    </section>

    <div className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <section aria-labelledby="paid" className="min-w-0"><h2 id="paid" className="font-serif text-2xl">Paid accounts</h2>
        <p className="mt-2 text-slate-700">{data.plans.business} Business · {data.plans.ocean} Ocean Sentinel</p>
        {!data.paidComplete && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Some payment records could not be read, so this list is incomplete.</p>}
        <PaidList paid={data.paid} />
      </section>
      <section aria-labelledby="setup" className="min-w-0"><h2 id="setup" className="font-serif text-2xl">Site setup</h2>
        <ul className={`${panel} mt-4 divide-y divide-slate-200`}>{data.setup.map(x => <li key={x.label} className="flex items-start gap-3 p-4 text-sm">{x.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-teal-800" aria-label="Ready" /> : <CircleAlert size={18} className="mt-0.5 shrink-0 text-amber-700" aria-label="Not ready" />}<span><strong className="font-semibold">{x.label}</strong><span className="block text-slate-600">{x.note}</span></span></li>)}</ul>
      </section>
    </div>
    <Members members={data.members} total={s.total} />
  </>;
}

function PaidList({ paid }: { paid: Paid[] }) {
  const kinds = Object.fromEntries([...new Set(paid.map(p => p.kind))].sort().map(k => [k, (p: Paid) => p.kind === k]));
  const { list, tools } = useListTools(paid, { noun: 'payments', text: p => `${p.who} ${p.kind} ${p.detail}`, filters: { Type: kinds }, sorts: { 'Newest first': by(p => p.at, true), 'Oldest first': by(p => p.at), 'Largest first': by(p => p.amount ?? -1, true), 'Name A to Z': by(p => p.who) } });
  if (!paid.length) return <p className={`${panel} mt-4 p-5 text-slate-700`}>No payments recorded yet.</p>;
  return <>{tools}<ul className={`${panel} divide-y divide-slate-200 overflow-hidden`}>{list.map((p, i) => <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-4 text-sm"><span className="min-w-0"><strong className="font-semibold">{p.who}</strong><span className="block text-slate-600">{p.kind}{p.detail && ` · ${p.detail}`}</span></span><span className="text-right">{p.amount !== null && <strong className="font-semibold">AED {p.amount.toLocaleString('en-AE')}</strong>}<span className="block text-slate-600">{day(p.at)}</span></span></li>)}{!list.length && <li className="p-5">No payments match.</li>}</ul></>;
}

type Col = { label: string; get: (m: Member) => string | number | null };
const COLS: Col[] = [{ label: 'Member', get: m => m.name || m.username || m.email }, { label: 'Joined', get: m => m.joined }, { label: 'Last sign-in', get: m => m.lastSignIn ?? '' }, { label: 'Signs in with', get: m => m.method }, { label: 'Email', get: m => (m.confirmed ? 1 : 0) }, { label: 'Plan', get: m => m.plan }];
function Members({ members, total }: { members: Member[]; total: number }) {
  const [q, setQ] = useState(''), [show, setShow] = useState('all'), [signed, setSigned] = useState('all'), [sort, setSort] = useState({ col: 1, desc: true }), [note, setNote] = useState<Record<string, string>>({}), [now] = useState(() => Date.now());
  const list = useMemo(() => members.filter(m => {
    const idle = m.lastSignIn ? now - Date.parse(m.lastSignIn) : Infinity;
    return (show === 'all' || (show === 'unconfirmed' ? !m.confirmed : show === 'free' ? m.plan === 'free' : show === 'new' ? now - Date.parse(m.joined) < 30 * 86400000 : m.plan !== 'free'))
      && (signed === 'all' || (signed === 'month' ? idle <= 30 * 86400000 : signed === 'quiet' ? idle > 30 * 86400000 && idle !== Infinity : idle === Infinity)) && `${m.email} ${m.name ?? ''} ${m.username ?? ''}`.toLowerCase().includes(q.trim().toLowerCase());
  }).sort(by(COLS[sort.col].get, sort.desc)), [members, q, show, signed, sort, now]);
  async function resend(m: Member) {
    setNote(n => ({ ...n, [m.id]: 'Sending…' }));
    try { const r = await fetch('/api/admin/issues', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ action: 'resendConfirmation', key: `unconfirmed:${m.id}` }) }), d = await r.json(); setNote(n => ({ ...n, [m.id]: r.ok ? 'Sent' : d.error })); }
    catch { setNote(n => ({ ...n, [m.id]: 'Could not send' })); }
  }
  return <section id="members" aria-labelledby="members-h" className="mt-10 scroll-mt-32"><h2 id="members-h" className="font-serif text-2xl">Members</h2>
    <div className="my-4 flex flex-wrap items-center gap-3"><input type="search" aria-label="Search members" value={q} onChange={e => setQ(e.target.value)} placeholder="Name or email" className={control} />
      <select aria-label="Show" value={show} onChange={e => setShow(e.target.value)} className={control}><option value="all">All members</option><option value="new">Joined in 30 days</option><option value="paid">Paid plans</option><option value="free">Free plan</option><option value="unconfirmed">Email not confirmed</option></select>
      <select aria-label="Last sign-in" value={signed} onChange={e => setSigned(e.target.value)} className={control}><option value="all">Any sign-in</option><option value="month">Signed in, 30 days</option><option value="quiet">Not for 30 days</option><option value="never">Never signed in</option></select>
      <span role="status" className="text-sm text-slate-600">{list.length} of {members.length}</span></div>
    {total > members.length && <p className="mb-2 text-sm text-slate-600">Showing the newest {members.length} of {total}.</p>}
    <div className={`${panel} relative overflow-x-auto`}><table className="w-full min-w-[860px] text-left text-sm"><thead className="border-b border-slate-200 text-slate-600"><tr>{COLS.map((c, i) => <th key={c.label} scope="col" aria-sort={sort.col === i ? (sort.desc ? 'descending' : 'ascending') : 'none'} className="p-2 font-medium"><button type="button" onClick={() => setSort({ col: i, desc: sort.col === i ? !sort.desc : i === 1 || i === 2 })} className="min-h-11 px-2 hover:text-[#15313f]">{c.label} <span aria-hidden="true">{sort.col === i ? (sort.desc ? '↓' : '↑') : '↕'}</span></button></th>)}<th scope="col" className="p-4 font-medium">Actions</th></tr></thead><tbody className="divide-y divide-slate-200">
      {list.map(m => <tr key={m.id}><td className="p-4"><span className="block font-semibold">{m.username ? <Link href={`/profile/${m.username}`} className="underline-offset-4 hover:underline">{m.name || m.username}</Link> : m.name || 'No name'}</span><span className="text-slate-600">{m.email}</span></td><td className="whitespace-nowrap p-4">{day(m.joined)}</td><td className="whitespace-nowrap p-4">{day(m.lastSignIn)}</td><td className="p-4 capitalize">{m.method}</td><td className="p-4">{m.confirmed ? 'Confirmed' : <span className="font-medium text-amber-800">Not confirmed</span>}</td><td className="p-4">{PLAN[m.plan]}</td><td className="whitespace-nowrap p-4">{m.email && <a href={`mailto:${m.email}`} className="text-teal-800 underline">Email</a>}{!m.confirmed && <button type="button" disabled={note[m.id] === 'Sending…' || note[m.id] === 'Sent'} onClick={() => resend(m)} className="ml-4 text-teal-800 underline disabled:no-underline">{note[m.id] ?? 'Resend confirmation'}</button>}</td></tr>)}
      {list.length === 0 && <tr><td colSpan={7} className="p-5 text-slate-700">No members match.</td></tr>}
    </tbody></table></div></section>;
}
