'use client';
import { rich } from '@/lib/i18n/rich';
import { useT } from '@/components/I18nProvider';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders, getSupabase } from '@/lib/supabase';

const EVERY = 60_000;
const NOTICE_MS = 15_000;
const noticeKey = (id: string) => `online-notice:${id}`;
const seen = (id: string) => { try { return localStorage.getItem(noticeKey(id)) === '1'; } catch { return false; } };
const markSeen = (id: string) => { try { localStorage.setItem(noticeKey(id), '1'); } catch { /* storage blocked: the notice shows again */ } };

/** Tells the site a signed-in member is here while the tab is in view, after showing them a one-time notice. */
export default function OnlineHeartbeat() {
  const { t, dir } = useT();
  const [userId, setUserId] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      if (!session) { setNotice(false); setReady(false); }
    });
    return () => subscription.unsubscribe();
  }, []);

  // Nobody is shown as online until the notice has been in front of them.
  useEffect(() => {
    if (!userId) return;
    let live = true;
    let wait: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const { data, error: failed } = await getSupabase().from('profiles').select('appear_offline').eq('id', userId).maybeSingle();
      if (!live || failed || !data) return;
      if (data.appear_offline || seen(userId)) { setNotice(false); setReady(true); return; }
      setNotice(true);
      wait = setTimeout(() => live && setReady(true), NOTICE_MS);
    })();
    return () => { live = false; clearTimeout(wait); };
  }, [userId]);

  useEffect(() => {
    if (!userId || !ready) return;
    const beat = async () => {
      if (document.visibilityState !== 'visible') return;
      try { await fetch('/api/online', { method: 'POST', headers: await getAuthHeaders() }); } catch { /* tried again in a minute */ }
    };
    void beat();
    const timer = setInterval(beat, EVERY);
    document.addEventListener('visibilitychange', beat);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', beat); };
  }, [userId, ready]);

  if (!notice || !userId) return null;

  const accept = () => { markSeen(userId); setNotice(false); setReady(true); };
  const hide = async () => {
    setBusy(true); setError(''); setReady(false);
    try {
      const r = await fetch('/api/profile/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ appear_offline: true }) });
      if (!r.ok) throw new Error();
      markSeen(userId); setNotice(false);
    } catch { setError(t('online.save_failed')); }
    setBusy(false);
  };
  return (
    <div role="region" dir={dir} aria-label={t('online.status')} className="fixed inset-x-4 bottom-20 z-40 rounded-2xl border border-slate-200 bg-white p-5 text-[#15313f] shadow-xl sm:end-auto sm:bottom-5 sm:w-96">
      <p className="font-serif text-lg">{t('online.notice_title')}</p>
      <p className="mt-1.5 text-sm text-slate-700">{rich(t('online.notice_text'), { link: c => <Link href="/settings" className="font-semibold text-teal-800 underline">{c}</Link> })}</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={accept} disabled={busy} className="min-h-11 rounded-full bg-[#23675e] px-5 text-sm font-semibold text-white hover:bg-[#174e47] disabled:opacity-60">{t('community.ok')}</button>
        <button type="button" onClick={hide} disabled={busy} className="min-h-11 rounded-full border border-slate-300 px-5 text-sm font-semibold text-[#15313f] hover:bg-slate-100 disabled:opacity-60">{busy ? t('community.saving') : t('online.appear_offline')}</button>
      </div>
    </div>
  );
}
