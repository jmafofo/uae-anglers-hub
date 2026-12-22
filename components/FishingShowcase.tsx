'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import LikeButton from '@/components/LikeButton';
import { getAuthHeaders } from '@/lib/supabase';
import type { RankedVideo } from '@/lib/video-month';
import type { Upload } from '@/lib/channel-uploads';
import type { FilmBrand } from '@/lib/home-advertising';
import { emitShowcase } from '@/lib/showcase-sync';
import { ExternalLink, Play, Pause, ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '@/components/I18nProvider';

// Shown when the voted list can't be loaded. Keep attribution attached to each original upload.
const CURATED = [
  { id: 'W4-Vie4zJ9g', creator: 'Mallu Anglers AUH', title: 'GT fishing in Abu Dhabi', source: 'https://www.youtube.com/watch?v=W4-Vie4zJ9g' },
  { id: 'cvph20t40zc', creator: 'Almheiri', title: 'A day offshore in Fujairah', source: 'https://www.youtube.com/watch?v=cvph20t40zc' },
  { id: 'DxmekXHELUI', creator: "The Angler’s Tales", title: 'Exploring Abu Dhabi’s fishing spots', source: 'https://www.youtube.com/watch?v=DxmekXHELUI' },
  { id: 'q0hxf5yMiA0', creator: 'Ashfaq Fishing', title: 'Kingfish fishing at Ajman Corniche', source: 'https://www.youtube.com/watch?v=q0hxf5yMiA0' },
];

type Clip = { id: string; creator: string; title: string; source: string; vote?: RankedVideo };

export default function FishingShowcase({ brands = [], videos = [], latest = [] }: { brands?: FilmBrand[]; videos?: RankedVideo[]; latest?: Upload[] }) {
  // Only the newest uploads of featured channels play. Older films stay on /videos;
  // they play here only if YouTube's feeds can't be read.
  // A new upload is liked through its channel's entry, so every clip has a Like button.
  const voted = new Map(videos.map(v => [v.videoId, v]));
  const entries = new Map(videos.map(v => [v.id, v]));
  const voteFor = (u: Upload): RankedVideo | undefined => voted.get(u.videoId)
    ?? (u.entryId ? entries.get(u.entryId) ?? { id: u.entryId, videoId: u.videoId, title: u.title, creator: u.creator, likes: 0 } : undefined);
  const fresh: Clip[] = latest.map(u => ({ id: u.videoId, creator: u.creator, title: u.title, source: `https://www.youtube.com/watch?v=${u.videoId}`, vote: voteFor(u) }));
  const fallback: Clip[] = videos.map(v => ({ id: v.videoId, creator: v.creator, title: v.title, source: `https://www.youtube.com/watch?v=${v.videoId}`, vote: v }));
  const { t, dir } = useT();
  const clips: Clip[] = fresh.length ? fresh : fallback.length ? fallback : CURATED;
  const count = clips.length;
  const [votes, setVotes] = useState<Record<string, { likes: number; liked: boolean }>>({});
  useEffect(() => {
    if (!videos.length && !latest.length) return;
    let live = true;
    (async () => {
      const r = await fetch('/api/videos', { headers: await getAuthHeaders() });
      if (!live || !r.ok) return;
      const d: { videos: RankedVideo[]; liked: string[] } = await r.json();
      setVotes(Object.fromEntries(d.videos.map(v => [v.id, { likes: v.likes, liked: d.liked.includes(v.id) }])));
    })().catch(() => {});
    return () => { live = false; };
  }, [videos, latest]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rotating, setRotating] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setRotating(!preference.matches); setPlaying(!preference.matches); };
    update(); preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % count);
    }, 45000);
    return () => window.clearInterval(timer);
  }, [rotating, count]);
  const clip = clips[index % count];
  const video = clip.vote;
  // Announce the playing clip (and its paid brands) so the hero spotlight
  // and the merchandise ticker can sync to it.
  useEffect(() => {
    emitShowcase({ clipId: clip.id, clipTitle: clip.title, clipCreator: clip.creator, brands: brands.filter(brand => brand.videoId === clip.id) });
  }, [clip.id, clip.title, clip.creator, brands]);
  return <section dir={dir} aria-label={t('showcase.aria_films')} className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl">
    <div className="flex items-center justify-between px-5 py-4"><p className="text-xs font-semibold uppercase tracking-widest text-teal-800">{t('showcase.eyebrow')}</p><span className="flex items-center gap-4 text-xs text-slate-600"><Link href="/videos" className="font-medium text-teal-800 underline-offset-4 hover:underline">{t('showcase.video_of_month')}</Link><span dir="ltr">{(index % count) + 1} / {count}</span></span></div>
    {/* Brand association lives in the hero's left column (HeroBrandSpotlight),
        synced via lib/showcase-sync — keeping the film panel clean. */}
    <div className="aspect-video bg-slate-950">
      {playing ? <iframe key={clip.id} src={`https://www.youtube-nocookie.com/embed/${clip.id}?autoplay=1&mute=1&playsinline=1&rel=0`} title={`${clip.title} — ${clip.creator}`} className="h-full w-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <button onClick={() => { setPlaying(true); setRotating(true); }} className="flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-teal-50 to-slate-100 p-6 hover:from-teal-100" aria-label={t('showcase.watch_by', { title: clip.title, creator: clip.creator })}><span className="rounded-full border border-teal-700/30 bg-teal-100 p-5"><Play size={26} /></span><span className="text-lg font-medium">{clip.title}</span><span className="text-xs text-slate-500">{t('showcase.play_muted')}</span></button>}
    </div>
    <div className="flex flex-wrap items-center gap-3 p-5"><div className="min-w-0 flex-1 basis-full sm:basis-40"><p className="font-semibold">{clip.creator}</p><a href={clip.source} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-teal-800">{t('showcase.watch_original')} <ExternalLink size={12} /></a></div><Link href="/videos/submit" className="order-last w-full rounded-lg bg-teal-50 px-4 py-2.5 text-center text-sm font-semibold text-teal-900 hover:bg-teal-100 min-[1440px]:order-none min-[1440px]:w-auto">{t('showcase.get_featured')}</Link>{video && <LikeButton key={video.id} endpoint={`/api/videos/${video.id}/like`} next="/videos" title={video.title} likes={votes[video.id]?.likes ?? video.likes} liked={votes[video.id]?.liked ?? false} onChange={(likes, liked) => setVotes(all => ({ ...all, [video.id]: { likes, liked } }))} />}<button onClick={() => { setRotating(value => !value); setPlaying(value => !value); }} className="rounded-full border border-slate-200 p-2 hover:bg-teal-50" aria-label={rotating ? t('showcase.pause') : t('showcase.play')}>{rotating ? <Pause size={18} /> : <Play size={18} />}</button>{clips.length > 1 && <><button onClick={() => setIndex(i => (i - 1 + clips.length) % clips.length)} className="rounded-full border border-slate-200 p-2 hover:bg-teal-50" aria-label={t('showcase.previous')}><ChevronLeft size={18} className="rtl:rotate-180" /></button><button onClick={() => setIndex(i => (i + 1) % clips.length)} className="rounded-full border border-slate-200 p-2 hover:bg-teal-50" aria-label={t('showcase.next')}><ChevronRight size={18} className="rtl:rotate-180" /></button></>}</div>
  </section>;
}
