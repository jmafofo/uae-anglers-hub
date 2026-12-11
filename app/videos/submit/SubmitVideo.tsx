'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import ShareVote from '@/components/ShareVote';
import { getAuthHeaders } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

type Mine = { id: string; kind: string; source_url: string; title: string | null; status: 'pending' | 'approved' | 'rejected'; review_note: string | null };

export default function SubmitVideo() {
  const { t } = useT();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  const [url, setUrl] = useState(''), [permission, setPermission] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sent, setSent] = useState(false), [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => {
      const headers = await getAuthHeaders();
      if (!live) return;
      setSignedIn(Boolean(headers.Authorization));
      if (!headers.Authorization) return;
      const r = await fetch('/api/videos', { headers });
      if (live && r.ok) setMine((await r.json()).mine);
    })().catch(() => live && setSignedIn(false));
    return () => { live = false; };
  }, [version]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setSent(false);
    try {
      const r = await fetch('/api/videos', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ url, permission }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error);
      setSent(true); setUrl(''); setPermission(false); setVersion(v => v + 1);
    } catch (x) { setError(x instanceof Error ? x.message : t('videos.try_again')); } finally { setBusy(false); }
  }
  if (signedIn === null) return <p className="mt-8 text-slate-700" role="status">{t('videos.loading')}</p>;
  if (!signedIn) return <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6"><p className="text-slate-700">{t('videos.need_account')}</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/signup?next=/videos/submit" className="coastal-button">{t('videos.create_account')}</Link><Link href="/login?next=/videos/submit" className="coastal-button secondary">{t('videos.sign_in')}</Link></div></div>;
  return <>
    <form onSubmit={submit} className="mt-8 space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
      <div><label htmlFor="video-url" className="block text-sm font-medium">{t('videos.link_label')}</label><input id="video-url" required maxLength={300} inputMode="url" autoComplete="off" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className="mt-1.5 w-full rounded-lg border border-slate-400 bg-white px-4 py-3 text-slate-900 placeholder-slate-500 [color-scheme:light]" /></div>
      <label className="flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" required checked={permission} onChange={e => setPermission(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-teal-800" />{t('videos.permission')}</label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {sent && <p role="status" className="rounded-lg bg-teal-50 p-4 text-sm font-medium text-teal-900">{t('videos.thanks')}</p>}
      <button type="submit" disabled={busy || !url.trim() || !permission} className="coastal-button w-full disabled:opacity-60">{busy ? t('videos.checking') : t('videos.submit_free')}</button>
    </form>
    {mine.length > 0 && <section className="mt-8" aria-labelledby="mine"><h2 id="mine" className="font-semibold">{t('videos.your_submissions')}</h2><ul className="mt-3 space-y-3">{mine.map(m => <li key={m.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium">{m.title ?? m.source_url}</span><span className="shrink-0 text-slate-700">{t(`videos.status_${m.status}`)}</span></div>{m.review_note && <p className="mt-1 text-sm text-slate-600">{m.review_note}</p>}{m.status === 'approved' && m.title && <div className="mt-3"><ShareVote kind="video" id={m.id} name={m.title} by="me" mine /></div>}</li>)}</ul></section>}
  </>;
}
