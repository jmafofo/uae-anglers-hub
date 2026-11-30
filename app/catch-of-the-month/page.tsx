import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { publicMetadata } from '@/lib/seo';
import { getCatchRanking, type RankedCatch } from '@/lib/catch-votes';
import { monthKey, monthName } from '@/lib/video-month';
import CatchRanking from './CatchRanking';

export const metadata = publicMetadata('/catch-of-the-month', 'UAE Catch of the Month', 'See this month’s catches from UAE anglers and vote for the catch of the month.');
export const dynamic = 'force-dynamic';

export default async function CatchOfTheMonth() {
  let catches: RankedCatch[] = [], last: RankedCatch | null = null, failed = false;
  try { const [now, before] = await Promise.all([getCatchRanking(), getCatchRanking(-1)]); catches = now; last = before[0]?.likes > 0 ? before[0] : null; } catch { failed = true; }
  return <main className="min-h-screen bg-[#f5f8f7] pb-20 pt-24 text-slate-900"><div className="coastal-wrap py-6">
    <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="coastal-eyebrow">Voted by anglers</p><h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">Catch of the month</h1><p className="mt-4 max-w-xl text-slate-700">Every public catch with a photo posted in {monthName(monthKey())} is in the running. Like your favourites; the most liked wins.</p></div><div className="flex flex-wrap gap-3"><Link href="/log-catch" className="coastal-button">Post your catch</Link><Link href="/videos" className="coastal-button secondary">Video of the month</Link></div></div>
    {last && <section aria-labelledby="last-winner" className="mt-8 flex items-center gap-4 rounded-2xl bg-[#112f3d] p-6 text-white"><Trophy size={30} className="shrink-0 text-[#e3c37a]" aria-hidden="true" /><div><h2 id="last-winner" className="text-sm font-semibold text-teal-100">Winner, {monthName(monthKey(new Date(), -1))}</h2><Link href={`/catches/${last.id}`} className="mt-1 block font-serif text-2xl underline-offset-4 hover:underline">{last.species}{last.weightKg ? `, ${last.weightKg} kg` : ''}</Link><p className="mt-1 text-sm text-slate-200">{last.angler} · {last.likes} {last.likes === 1 ? 'like' : 'likes'}</p></div></section>}
    {failed ? <p role="alert" className="mt-8 rounded-xl bg-white p-8">Catches couldn’t be loaded. Please try again shortly.</p> : <CatchRanking initial={catches} />}
  </div></main>;
}
