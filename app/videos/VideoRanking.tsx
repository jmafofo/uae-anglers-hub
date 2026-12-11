'use client';
import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import ShareVote from '@/components/ShareVote';
import LikeButton from '@/components/LikeButton';
import { getAuthHeaders } from '@/lib/supabase';
import type { RankedVideo } from '@/lib/video-month';
import { useT } from '@/components/I18nProvider';

export default function VideoRanking({ initial, single = false }: { initial: RankedVideo[]; single?: boolean }) {
  // Order stays put while you vote, so a card never jumps away from under your finger.
  const { t } = useT();
  const [videos, setVideos] = useState(initial);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) return;
      const r = await fetch('/api/videos', { headers });
      if (!live || !r.ok) return;
      const d: { liked: string[]; mine: { id: string }[] } = await r.json();
      if (live) { setLiked(new Set(d.liked)); setMine(new Set(d.mine.map(m => m.id))); }
    })().catch(() => {});
    return () => { live = false; };
  }, []);
  if (!videos.length) return <p className="mt-8 rounded-xl bg-white p-8 text-slate-700">{t('videos.none')}</p>;
  return <ol className={`mt-8 grid gap-5 ${single ? '' : 'sm:grid-cols-2'}`}>{videos.map((v, i) => <li key={v.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div className="aspect-video bg-slate-950">{playing === v.id
      ? <iframe src={`https://www.youtube-nocookie.com/embed/${v.videoId}?autoplay=1&rel=0`} title={`${v.title}, ${v.creator}`} className="h-full w-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      : <button type="button" onClick={() => setPlaying(v.id)} aria-label={t('videos.play', { title: v.title })} className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#163b48] to-[#0b2532] p-6 text-white"><span className="rounded-full bg-white/15 p-4"><Play size={26} aria-hidden="true" /></span><span className="line-clamp-2 text-center text-lg font-medium">{v.title}</span></button>}</div>
    <div className="flex items-start gap-3 p-5">{!single && <span className="font-serif text-2xl text-teal-900" aria-label={t('videos.rank', { n: i + 1 })}>{i + 1}</span>}<div className="min-w-0 flex-1"><h2 className="line-clamp-2 font-semibold">{v.title}</h2><a href={`https://www.youtube.com/watch?v=${v.videoId}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-teal-800 underline-offset-4 hover:underline">{t('videos.on_youtube', { creator: v.creator })}</a></div>
      <LikeButton endpoint={`/api/videos/${v.id}/like`} next={single ? `/videos/${v.id}` : '/videos'} title={v.title} likes={v.likes} liked={liked.has(v.id)} onChange={(likes, on) => { setVideos(all => all.map(x => (x.id === v.id ? { ...x, likes } : x))); setLiked(s => { const n = new Set(s); if (on) n.add(v.id); else n.delete(v.id); return n; }); }} /></div>
    <div className="border-t border-slate-100 px-5 py-4"><ShareVote kind="video" id={v.id} name={v.title} by={v.creator} mine={mine.has(v.id)} /></div>
  </li>)}</ol>;
}
