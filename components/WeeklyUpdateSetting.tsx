'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';

type Prefs = { active: boolean; coast: 'gulf' | 'oman' | 'both' };
export default function WeeklyUpdateSetting() {
  const [prefs, setPrefs] = useState<Prefs | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  useEffect(() => {
    let live = true;
    (async () => { const r = await fetch('/api/weekly-updates', { headers: await getAuthHeaders() }); if (!r.ok) throw 0; const d = await r.json(); if (live) setPrefs(d); })().catch(() => live && setNote('This setting is unavailable.'));
    return () => { live = false; };
  }, []);
  async function save(next: Prefs) {
    const before = prefs; setPrefs(next); setBusy(true); setNote('');
    try {
      const r = await fetch('/api/weekly-updates', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify(next) });
      if (!r.ok) throw 0; setNote('Saved');
    } catch { setPrefs(before); setNote('Could not save. Please try again.'); }
    setBusy(false);
  }
  return <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-[#15313f]">
    <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#23675e]" checked={prefs?.active ?? false} disabled={!prefs || busy} onChange={e => prefs && save({ ...prefs, active: e.target.checked })} />
      <span><span className="font-semibold">Weekly fishing update by email</span><span className="mt-1 block text-slate-600">Moon and tides, sea and wind, and official rule changes. At most one email a week, and none in a quiet week. <Link href="/weekly-updates" className="text-teal-800 underline">See this week</Link></span></span></label>
    {prefs?.active && <label className="mt-4 block">Where you fish<select value={prefs.coast} disabled={busy} onChange={e => save({ ...prefs, coast: e.target.value as Prefs['coast'] })} className="ml-3 rounded-lg border border-slate-400 bg-white p-2">
      <option value="both">Both coasts</option><option value="gulf">Arabian Gulf</option><option value="oman">Gulf of Oman (Fujairah)</option></select></label>}
    <p role="status" className="mt-2 text-slate-600">{note}</p>
  </section>;
}
