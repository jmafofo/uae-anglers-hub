'use client';
import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/supabase';
import type { Check } from '@/lib/health';

const BADGE = { ok: 'bg-teal-50 text-teal-800 border-teal-200', fail: 'bg-red-50 text-red-800 border-red-200', missing: 'bg-amber-50 text-amber-900 border-amber-200' };
const WORD = { ok: 'Working', fail: 'Failing', missing: 'Not set' };

export default function HealthPage() {
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [error, setError] = useState('');
  const [at, setAt] = useState('');
  const [run, setRun] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const r = await fetch('/api/admin/health', { headers: await getAuthHeaders() });
      const d = await r.json().catch(() => ({}));
      if (!live) return;
      if (!r.ok) setError(d.error ?? 'Could not run the checks.');
      else { setChecks(d.checks); setAt(new Date(d.checkedAt).toLocaleString('en-GB', { timeZone: 'Asia/Dubai' })); }
    })();
    return () => { live = false; };
  }, [run]);

  const [push, setPush] = useState<{ phone: string; n: number; ok: boolean; error: string | null }[] | null>(null);
  const [pushNote, setPushNote] = useState('');
  async function testPush() {
    setPush(null); setPushNote('Sending…');
    const r = await fetch('/api/admin/push-test', { method: 'POST', headers: await getAuthHeaders() });
    const d = await r.json().catch(() => ({}));
    setPushNote(r.ok ? d.note ?? '' : d.error ?? 'Could not send.');
    if (r.ok) setPush(d.results);
  }

  const failing = checks?.filter(c => c.status !== 'ok').length ?? 0;
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      <h1 className="text-2xl font-semibold text-[#15313f]">API keys and services</h1>
      <p className="mt-1 text-sm text-slate-600">Each check makes a tiny real request. Keys are never shown.</p>
      {error && <p className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {!checks && !error && <p className="mt-6 text-sm text-slate-600">Checking…</p>}
      {checks && <>
        <p className="mt-6 text-sm text-slate-700">{failing ? `${failing} need attention.` : 'Everything is working.'} Checked {at} UAE time. <button onClick={() => { setChecks(null); setRun(n => n + 1); }} className="ml-2 font-semibold text-teal-800 underline">Check again</button></p>
        <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {checks.map(c => (
            <li key={c.name} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_7rem] sm:items-center">
              <div><p className="text-sm font-semibold text-[#15313f]">{c.name} <span className="font-normal text-slate-500">· {c.uses}</span></p><p className="text-xs text-slate-600">{c.detail}</p></div>
              <span className={`justify-self-start rounded-full border px-2.5 py-0.5 text-xs font-semibold sm:justify-self-end ${BADGE[c.status]}`}>{WORD[c.status]}</span>
            </li>
          ))}
        </ul>
      </>}
      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[#15313f]">Phone notifications</h2>
        <p className="mt-1 text-sm text-slate-600">Sends a test notification to the phones signed in to your account, and shows what Apple or Google answered.</p>
        <button onClick={testPush} className="mt-3 rounded-lg bg-[#23675e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#174e47]">Send me a test notification</button>
        {pushNote && <p className="mt-3 text-sm text-slate-700">{pushNote}</p>}
        {push && push.length > 0 && <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {push.map(p => <li key={p.n} className="flex items-center justify-between px-4 py-3 text-sm"><span>{p.phone} {p.n}{p.error ? <span className="ml-2 text-xs text-slate-600">{p.error}</span> : null}</span><span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${p.ok ? BADGE.ok : BADGE.fail}`}>{p.ok ? 'Sent' : 'Failed'}</span></li>)}
        </ul>}
      </section>
    </main>
  );
}
