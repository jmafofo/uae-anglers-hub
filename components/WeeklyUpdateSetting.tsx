'use client';
import { useT } from '@/components/I18nProvider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';

type Prefs = { active: boolean; coast: 'gulf' | 'oman' | 'both' };
export default function WeeklyUpdateSetting() {
  const { t } = useT();
  const [prefs, setPrefs] = useState<Prefs | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  useEffect(() => {
    let live = true;
    (async () => { const r = await fetch('/api/weekly-updates', { headers: await getAuthHeaders() }); if (!r.ok) throw 0; const d = await r.json(); if (live) setPrefs(d); })().catch(() => live && setNote(t('weekly.setting_unavailable')));
    return () => { live = false; };
  }, []);
  async function save(next: Prefs) {
    const before = prefs; setPrefs(next); setBusy(true); setNote('');
    try {
      const r = await fetch('/api/weekly-updates', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify(next) });
      if (!r.ok) throw 0; setNote(t('weekly.saved'));
    } catch { setPrefs(before); setNote(t('weekly.save_failed')); }
    setBusy(false);
  }
  return <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-[#15313f]">
    <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#23675e]" checked={prefs?.active ?? false} disabled={!prefs || busy} onChange={e => prefs && save({ ...prefs, active: e.target.checked })} />
      <span><span className="font-semibold">{t('weekly.setting_title')}</span><span className="mt-1 block text-slate-600">{t('weekly.setting_text')} <Link href="/weekly-updates" className="text-teal-800 underline">{t('weekly.see_week')}</Link></span></span></label>
    {prefs?.active && <label className="mt-4 block">{t('weekly.where_fish')}<select value={prefs.coast} disabled={busy} onChange={e => save({ ...prefs, coast: e.target.value as Prefs['coast'] })} className="ms-3 rounded-lg border border-slate-400 bg-white p-2">
      <option value="both">{t('weekly.coast_both')}</option><option value="gulf">{t('weekly.coast_gulf')}</option><option value="oman">{t('weekly.coast_oman')}</option></select></label>}
    <p role="status" className="mt-2 text-slate-600">{note}</p>
  </section>;
}
