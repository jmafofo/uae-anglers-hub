'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, CircleAlert } from 'lucide-react';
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
    <section aria-labelledby="attention" className="mt-8"><h2 id="attention" className="font-serif text-2xl">Needs your attention</h2>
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
        <div className={`${panel} mt-4 overflow-hidden`}>{data.paid.length === 0 ? <p className="p-5 text-slate-700">No payments recorded yet.</p> : <ul className="divide-y divide-slate-200">{data.paid.map((p, i) => <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-4 text-sm"><span className="min-w-0"><strong className="font-semibold">{p.who}</strong><span className="block text-slate-600">{p.kind}{p.detail && ` · ${p.detail}`}</span></span><span className="text-right">{p.amount !== null && <strong className="font-semibold">AED {p.amount.toLocaleString('en-AE')}</strong>}<span className="block text-slate-600">{day(p.at)}</span></span></li>)}</ul>}</div>
      </section>
      <section aria-labelledby="setup" className="min-w-0"><h2 id="setup" className="font-serif text-2xl">Site setup</h2>
        <ul className={`${panel} mt-4 divide-y divide-slate-200`}>{data.setup.map(x => <li key={x.label} className="flex items-start gap-3 p-4 text-sm">{x.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-teal-800" aria-label="Ready" /> : <CircleAlert size={18} className="mt-0.5 shrink-0 text-amber-700" aria-label="Not ready" />}<span><strong className="font-semibold">{x.label}</strong><span className="block text-slate-600">{x.note}</span></span></li>)}</ul>
        <nav aria-label="Admin pages" className="mt-5 flex flex-wrap gap-2">{[['/admin/dealers', 'Dealers'], ['/admin/charters', 'Charters'], ['/admin/videos', 'Videos'], ['/admin/moderation', 'Moderation'], ['/admin/contributions', 'Spots'], ['/admin/banner-bids', 'Ad bids'], ['/admin/ads', 'Ads'], ['/admin/news', 'News']].map(([href, label]) => <Link key={href} href={href} className="coastal-chip">{label}</Link>)}</nav>
      </section>
    </div>
    <Members members={data.members} total={s.total} />
  </>;
}

function Members({ members, total }: { members: Member[]; total: number }) {
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const list = useMemo(() => members.filter(m => (show === 'all' || (show === 'unconfirmed' ? !m.confirmed : m.plan !== 'free')) && `${m.email} ${m.name ?? ''} ${m.username ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())), [members, q, show]);
  return <section id="members" aria-labelledby="members-h" className="mt-10 scroll-mt-20"><div className="flex flex-wrap items-end justify-between gap-4"><h2 id="members-h" className="font-serif text-2xl">Members</h2>
    <div className="flex flex-wrap gap-3"><input type="search" aria-label="Search members" value={q} onChange={e => setQ(e.target.value)} placeholder="Name or email" className="min-h-11 rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-900 placeholder-slate-500 [color-scheme:light]" /><select aria-label="Show" value={show} onChange={e => setShow(e.target.value)} className="min-h-11 rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-900 [color-scheme:light]"><option value="all">All members</option><option value="paid">Paid plans</option><option value="unconfirmed">Email not confirmed</option></select></div></div>
    {total > members.length && <p className="mt-2 text-sm text-slate-600">Showing the newest {members.length} of {total}.</p>}
    <div className={`${panel} relative mt-4 overflow-x-auto`}><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b border-slate-200 text-slate-600"><tr>{['Member', 'Joined', 'Last sign-in', 'Signs in with', 'Email', 'Plan'].map(h => <th key={h} scope="col" className="p-4 font-medium">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-200">
      {list.map(m => <tr key={m.id}><td className="p-4"><span className="block font-semibold">{m.username ? <Link href={`/profile/${m.username}`} className="underline-offset-4 hover:underline">{m.name || m.username}</Link> : m.name || 'No name'}</span><span className="text-slate-600">{m.email}</span></td><td className="whitespace-nowrap p-4">{day(m.joined)}</td><td className="whitespace-nowrap p-4">{day(m.lastSignIn)}</td><td className="p-4 capitalize">{m.method}</td><td className="p-4">{m.confirmed ? 'Confirmed' : <span className="font-medium text-amber-800">Not confirmed</span>}</td><td className="p-4">{PLAN[m.plan]}</td></tr>)}
      {list.length === 0 && <tr><td colSpan={6} className="p-5 text-slate-700">No members match.</td></tr>}
    </tbody></table></div></section>;
}
