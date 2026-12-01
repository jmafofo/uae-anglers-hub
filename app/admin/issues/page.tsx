'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';
import { control } from '@/components/admin/ListTools';
import { actionsFor, applyFilters, DEFAULTS, ISSUE_TYPES, readFilters, SORTS, URGENCY, writeFilters, type Action, type Filters, type Issue, type IssueType } from '@/lib/admin-issues';

const when = (d: string) => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const LOG = { handled: 'Marked as handled', reopened: 'Reopened', note: 'Note', acted: 'Done' };
export default function Issues() {
  const [issues, setIssues] = useState<Issue[] | null>(null), [failed, setFailed] = useState<string[]>([]), [message, setMessage] = useState('Loading…'), [f, setF] = useState<Filters>(DEFAULTS), [now, setNow] = useState(0), [picked, setPicked] = useState<Set<string>>(new Set()), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const load = useCallback(async () => {
    const r = await fetch('/api/admin/issues', { headers: await getAuthHeaders() }), d = await r.json();
    if (r.ok) { setIssues(d.issues); setFailed(d.failed); setNow(Date.now()); setMessage(''); } else setMessage(r.status === 401 ? 'out' : d.error);
  }, []);
  useEffect(() => { const id = setTimeout(() => setF(readFilters(new URLSearchParams(window.location.search)))); load().catch(() => setMessage('Issues could not be loaded.')); return () => clearTimeout(id); }, [load]);
  const set = (change: Partial<Filters>) => { const next = { ...f, ...change }; setF(next); setPicked(new Set()); const q = writeFilters(next); window.history.replaceState(null, '', q ? `?${q}` : window.location.pathname); };
  const list = useMemo(() => applyFilters(issues ?? [], f, now), [issues, f, now]);
  const counts = useMemo(() => { const c: Partial<Record<IssueType, number>> = {}; for (const i of issues ?? []) if (!i.handled) c[i.type] = (c[i.type] ?? 0) + 1; return c; }, [issues]);
  const post = async (url: string, method: string, body: unknown) => { const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify(body) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'That did not work.'); };
  const run = async (work: () => Promise<void>, done: string) => { setBusy(true); setNote(''); try { await work(); await load(); setPicked(new Set()); setNote(done); return true; } catch (e) { setNote(e instanceof Error ? e.message : 'That did not work.'); return false; } finally { setBusy(false); } };
  const mark = (action: 'handled' | 'reopened', keys: string[]) => run(() => post('/api/admin/issues', 'POST', { action, keys }), action === 'handled' ? `${keys.length} marked as handled.` : `${keys.length} reopened.`);
  const act = (i: Issue, a: Action, text: string) => run(async () => {
    await post(a.url, a.method, a.note ? { ...a.body, [a.note]: text } : a.body);
    // Kept for the history. The decision itself is already saved.
    if (a.url !== '/api/admin/issues') await post('/api/admin/issues', 'POST', { action: 'acted', key: i.key, note: [a.label, text].filter(Boolean).join(': ').slice(0, 1000) }).catch(() => {});
  }, `${a.label}: saved.`);
  const addNote = (i: Issue, text: string) => run(() => post('/api/admin/issues', 'POST', { action: 'note', key: i.key, note: text }), 'Note saved.');
  const select = (label: string, k: keyof Filters, opts: [string, string][]) => <label className="text-sm text-slate-700">{label}<select value={f[k]} onChange={e => set({ [k]: e.target.value } as Partial<Filters>)} className={`${control} mt-1 block`}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const all = list.length > 0 && list.every(i => picked.has(i.key)), chosen = list.filter(i => picked.has(i.key)).map(i => i.key);
  return <div className="min-h-screen bg-[#f5f8f7] px-4 pb-24 text-slate-900 sm:px-6"><div className="mx-auto max-w-6xl">
    <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="font-serif text-4xl tracking-tight">Issues</h1><button type="button" disabled={busy} onClick={() => run(load, 'Up to date.')} className="coastal-button secondary !min-h-11 !py-2">Refresh</button></div>
    {message && <p role="status" className="mt-6">{message === 'out' ? <Link href="/login?next=/admin/issues" className="text-teal-800 underline">Sign in</Link> : message}</p>}
    {issues && <>
      {failed.length > 0 && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">These could not be checked, so the list is incomplete: {failed.join(', ')}.</p>}
      <div className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <label className="text-sm text-slate-700">Search<input type="search" value={f.q} onChange={e => set({ q: e.target.value })} placeholder="Name, email or words" className={`${control} mt-1 block`} /></label>
        {select('Type', 'type', [['all', 'All types'], ...(Object.entries(ISSUE_TYPES).map(([k, l]) => [k, `${l} (${counts[k as IssueType] ?? 0})`] as [string, string]))])}
        {select('Show', 'state', [['open', 'Open'], ['handled', 'Handled'], ['all', 'Open and handled']])}
        {select('Urgency', 'urgency', [['all', 'Any'], ['high', 'High'], ['normal', 'Normal'], ['low', 'Low']])}
        {select('Age', 'age', [['all', 'Any'], ['day', 'Last 24 hours'], ['week', 'Last 7 days'], ['older', 'Over 7 days']])}
        {select('Sort', 'sort', Object.entries(SORTS))}
        {writeFilters({ ...f, sort: DEFAULTS.sort }) && <button type="button" onClick={() => set({ ...DEFAULTS, sort: f.sort })} className="min-h-11 text-sm font-medium text-teal-800 underline">Clear filters</button>}
      </div>
      <div className="mt-4 flex min-h-11 flex-wrap items-center gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[#23675e]" checked={all} disabled={!list.length} onChange={() => setPicked(all ? new Set() : new Set(list.map(i => i.key)))} />Select all shown</label><span role="status">{list.length} {list.length === 1 ? 'issue' : 'issues'}</span>
        {chosen.length > 0 && <><button type="button" disabled={busy} onClick={() => mark('handled', chosen.slice(0, 200))} className="coastal-button !min-h-11 !py-2">Mark {chosen.length} as handled</button><button type="button" disabled={busy} onClick={() => mark('reopened', chosen.slice(0, 200))} className="coastal-button secondary !min-h-11 !py-2">Reopen</button></>}</div>
      {list.length === 0 ? <p className="mt-2 rounded-2xl border border-slate-200 bg-white p-6">{issues.some(i => !i.handled) ? 'No issues match these filters.' : 'Nothing is open.'}</p>
        : <ul className="mt-2 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">{list.map(i => <IssueRow key={i.key} i={i} now={now} busy={busy} picked={picked.has(i.key)} pick={() => setPicked(p => { const n = new Set(p); if (n.has(i.key)) n.delete(i.key); else n.add(i.key); return n; })} mark={mark} act={act} addNote={addNote} />)}</ul>}
    </>}
    <p role="status" aria-live="polite" className={note ? 'fixed inset-x-4 bottom-4 z-40 mx-auto max-w-xl rounded-xl bg-[#15313f] p-4 text-center text-white shadow-lg' : 'sr-only'}>{note}</p>
  </div></div>;
}

function IssueRow({ i, now, busy, picked, pick, mark, act, addNote }: { i: Issue; now: number; busy: boolean; picked: boolean; pick: () => void; mark: (a: 'handled' | 'reopened', k: string[]) => void; act: (i: Issue, a: Action, text: string) => Promise<boolean>; addNote: (i: Issue, text: string) => Promise<boolean> }) {
  const [text, setText] = useState(''), [asking, setAsking] = useState<Action | null>(null), [open, setOpen] = useState(false);
  const days = Math.max(0, Math.floor((now - Date.parse(i.at)) / 86400000)), u = URGENCY[i.type], actions = actionsFor(i);
  const go = async (a: Action) => { if (a.confirm && asking !== a) { setAsking(a); return; } setAsking(null); if (await act(i, a, text.trim())) setText(''); };
  return <li className="flex gap-4 p-4 sm:p-5"><input type="checkbox" aria-label={`Select ${i.title}`} checked={picked} onChange={pick} className="mt-1 h-5 w-5 shrink-0 accent-[#23675e]" />
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><p className="min-w-0 break-words font-semibold">{i.title}</p><p className="text-sm text-slate-600">{Date.parse(i.at) > now ? `In ${Math.ceil((Date.parse(i.at) - now) / 86400000)} days` : days === 0 ? 'Today' : days === 1 ? '1 day' : `${days} days`}</p></div>
      <p className="mt-1 text-sm text-slate-700"><span className={u === 'high' ? 'font-semibold text-red-700' : u === 'normal' ? 'font-medium text-teal-800' : ''}>{ISSUE_TYPES[i.type]}</span>{i.who && ` · ${i.who}`}{i.handled && ' · Handled'}</p>
      {i.detail && <p className="mt-2 line-clamp-2 break-words text-sm text-slate-700">{i.detail}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"><button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 font-medium text-teal-800 underline">{open ? 'Close' : 'Address'}</button>{i.href && <Link href={i.href} className="font-medium text-teal-800 underline">Open full page</Link>}<button type="button" disabled={busy} onClick={() => mark(i.handled ? 'reopened' : 'handled', [i.key])} className="min-h-11 font-medium text-teal-800 underline">{i.handled ? 'Reopen' : 'Mark as handled'}</button></div>
      {open && <div className="mt-2 rounded-xl bg-[#f1f6f5] p-4 text-sm">
        {i.detail && <p className="whitespace-pre-line break-words">{i.detail}</p>}
        <p className="mt-2 text-slate-700">{when(i.at)}, UAE time{i.email && <> · <a href={`mailto:${i.email}`} className="text-teal-800 underline">{i.email}</a></>}</p>
        <label className="mt-3 block">{actions.some(a => a.note) ? 'Reason or note' : 'Private note'}<textarea value={text} maxLength={500} rows={2} onChange={e => setText(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5" /></label>
        <div className="mt-3 flex flex-wrap gap-3">{actions.map(a => <button key={a.label} type="button" disabled={busy || (a.needsNote && text.trim().length < 5)} onClick={() => go(a)} className="coastal-button secondary !min-h-11 !py-2 disabled:opacity-50">{a.label}</button>)}<button type="button" disabled={busy || !text.trim()} onClick={async () => { if (await addNote(i, text.trim())) setText(''); }} className="coastal-button secondary !min-h-11 !py-2 disabled:opacity-50">Save private note</button></div>
        {asking && <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3"><p>{asking.confirm}</p><div className="mt-2 flex gap-3"><button type="button" disabled={busy} onClick={() => go(asking)} className="coastal-button !min-h-11 !py-2">Yes, {asking.label.toLowerCase()}</button><button type="button" onClick={() => setAsking(null)} className="coastal-button secondary !min-h-11 !py-2">Cancel</button></div></div>}
        {i.log.length > 0 && <ul className="mt-4 space-y-1 border-t border-slate-200 pt-3">{i.log.map((l, n) => <li key={n}><strong>{LOG[l.action]}</strong>{l.note && `: ${l.note}`} <span className="text-slate-600">{when(l.at)}</span></li>)}</ul>}
      </div>}
    </div></li>;
}
