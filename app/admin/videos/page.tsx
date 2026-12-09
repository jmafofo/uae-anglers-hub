'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { by, useListTools } from '@/components/admin/ListTools';
import { getAuthHeaders } from '@/lib/supabase';

type Video = { id: string; kind: string; source_url: string; video_id: string | null; title: string | null; creator: string | null; status: string; profiles: { username: string | null; display_name: string | null } | null };
const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 text-slate-900 [color-scheme:light]';
const NONE: Video[] = [];
export default function AdminVideos() {
  const [videos, setVideos] = useState<Video[] | null>(null), [message, setMessage] = useState('Loading videos…'), [signedOut, setSignedOut] = useState(false), [version, setVersion] = useState(0);
  const { list, tools } = useListTools(videos ?? NONE, { noun: 'videos', text: v => `${v.title ?? ''} ${v.creator ?? ''} ${v.source_url} ${v.profiles?.display_name ?? ''}`, filters: { Status: { Waiting: v => v.status === 'pending', Approved: v => v.status === 'approved', Rejected: v => v.status === 'rejected' } }, sorts: { 'Waiting first': by(v => (v.status === 'pending' ? 0 : 1)), 'Title A to Z': by(v => v.title), 'Creator A to Z': by(v => v.creator) } });
  useEffect(() => {
    let live = true;
    (async () => {
      const r = await fetch('/api/admin/videos', { headers: await getAuthHeaders() }); const d = await r.json();
      if (!live) return;
      if (r.ok) { setVideos(d.videos); setMessage(d.videos.some((v: Video) => v.status === 'pending') ? '' : 'Nothing waiting for review.'); } else { setSignedOut(r.status === 401); setMessage(r.status === 401 ? 'Sign in required' : d.error); }
    })().catch(() => live && setMessage('Videos are unavailable'));
    return () => { live = false; };
  }, [version]);
  return <main className="min-h-screen bg-slate-50 px-5 pb-16 pt-28 text-slate-900"><div className="mx-auto max-w-3xl"><h1 className="font-serif text-4xl">Video submissions</h1><p className="mt-2 text-slate-700">Approved videos appear on the home page and can be voted for. An approved channel is followed: its 2 newest uploads lead the home page.</p>
    {message && <p className="mt-6" role="status">{message} {signedOut && <Link href="/login?next=/admin/videos" className="font-medium text-teal-800 underline">Sign in</Link>}</p>}
    {videos && videos.length > 0 && tools}
    <ul className="mt-6 space-y-4">{list.map(v => <Card key={`${v.id}-${v.status}`} v={v} done={() => setVersion(n => n + 1)} />)}</ul></div></main>;
}
function Card({ v, done }: { v: Video; done: () => void }) {
  const [videoUrl, setVideoUrl] = useState(''), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save(status: string) {
    setBusy(true); setError('');
    try { const r = await fetch('/api/admin/videos', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify({ id: v.id, status, note, videoUrl }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); done(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save'); setBusy(false); }
  }
  const pending = v.status === 'pending';
  return <li className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex justify-between gap-3"><h2 className="font-semibold">{v.title ?? 'Channel'}</h2><span className="text-sm text-slate-700">{pending ? 'Waiting' : 'Featured'}</span></div>
    <p className="mt-1 text-sm text-slate-700">{v.creator}{v.creator && ' · '}{v.profiles ? `sent by ${v.profiles.display_name || v.profiles.username || 'a member'}` : 'chosen by UAEAngler'}</p>
    <a href={v.source_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block break-all text-sm text-teal-800 underline">{v.source_url}</a>
    {pending && v.kind === 'channel' && <label className="mt-3 block text-sm">Video from this channel to put up for the vote (optional: their newest upload is used if left empty)<input value={videoUrl} onChange={e => setVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className={field} /></label>}
    <label className="mt-3 block text-sm">Note to the member (they can see this)<input value={note} maxLength={500} onChange={e => setNote(e.target.value)} className={field} /></label>
    <div className="mt-4 flex gap-3">{pending && <button type="button" disabled={busy} onClick={() => save('approved')} className="coastal-button disabled:opacity-50">Approve</button>}<button type="button" disabled={busy} onClick={() => save('rejected')} className="coastal-button secondary disabled:opacity-50">{pending ? 'Decline' : 'Remove'}</button></div>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}</li>;
}
