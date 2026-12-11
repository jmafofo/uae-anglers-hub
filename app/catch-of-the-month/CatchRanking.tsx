'use client';
import { useT } from '@/components/I18nProvider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Camera } from 'lucide-react';
import ShareVote from '@/components/ShareVote';
import LikeButton from '@/components/LikeButton';
import { getAuthHeaders } from '@/lib/supabase';
import type { RankedCatch } from '@/lib/catch-votes';

export default function CatchRanking({ initial, single = false, closed = false }: { initial: RankedCatch[]; single?: boolean; closed?: boolean }) {
  const { t } = useT();
  const [catches, setCatches] = useState(initial);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [broken, setBroken] = useState<Set<string>>(new Set());
  useEffect(() => {
    let live = true;
    (async () => {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) return;
      const r = await fetch('/api/catches/ranking', { headers });
      if (!live || !r.ok) return;
      const d: { liked: string[]; mine: string[] } = await r.json();
      if (live) { setLiked(new Set(d.liked)); setMine(new Set(d.mine)); }
    })().catch(() => {});
    return () => { live = false; };
  }, []);
  if (!catches.length) return <div className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center"><Camera size={40} className="mx-auto text-teal-800" aria-hidden="true" /><h2 className="mt-4 font-serif text-2xl">{t('cotm.open_title')}</h2><p className="mx-auto mt-3 max-w-md text-slate-700">{t('cotm.open_text')}</p><Link href="/log-catch" className="coastal-button mt-6">{t('cotm.post_catch')}</Link></div>;
  return <ol className={`mt-8 grid gap-5 ${single ? '' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>{catches.map((c, i) => <li key={c.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <Link href={`/catches/${c.id}`} className="block aspect-[4/3] bg-slate-100">{broken.has(c.id) ? <span className="flex h-full items-center justify-center text-teal-800"><Camera size={44} aria-hidden="true" /><span className="sr-only">{c.species}</span></span>
      /* eslint-disable-next-line @next/next/no-img-element -- member uploads */
      : <img src={c.photo} alt={t('cotm.photo_alt', { species: c.species, angler: c.angler })} loading="lazy" className="h-full w-full object-cover" onError={() => setBroken(s => new Set(s).add(c.id))} />}</Link>
    <div className="flex items-start gap-3 p-5">{!single && <span className="font-serif text-2xl text-teal-900" aria-label={t('cotm.rank', { n: i + 1 })}>{i + 1}</span>}<div className="min-w-0 flex-1"><h2 className="font-semibold"><Link href={`/catches/${c.id}`} className="underline-offset-4 hover:underline">{c.species}{c.weightKg ? `, ${c.weightKg} kg` : ''}</Link></h2><p className="mt-1 truncate text-sm text-slate-700">{c.username ? <Link href={`/profile/${c.username}`} className="underline-offset-4 hover:underline">{c.angler}</Link> : c.angler}</p></div>
      {closed ? <span className="text-sm text-slate-700">{t(c.likes === 1 ? 'cotm.like_one' : 'cotm.likes', { n: c.likes })}</span> : <LikeButton endpoint={`/api/catches/${c.id}/vote`} next={single ? `/catch-of-the-month/${c.id}` : '/catch-of-the-month'} title={`${c.species} by ${c.angler}`} likes={c.likes} liked={liked.has(c.id)} onChange={(likes, on) => { setCatches(all => all.map(x => (x.id === c.id ? { ...x, likes } : x))); setLiked(s => { const n = new Set(s); if (on) n.add(c.id); else n.delete(c.id); return n; }); }} />}</div>
    {!closed && <div className="border-t border-slate-100 px-5 py-4"><ShareVote kind="catch" id={c.id} name={`${c.species}${c.weightKg ? `, ${c.weightKg} kg` : ''}`} by={c.angler} mine={mine.has(c.id)} /></div>}
  </li>)}</ol>;
}
