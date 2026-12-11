import { monthLabel } from '@/lib/i18n/time';
import { getT } from '@/lib/i18n/server';
import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { publicMetadata } from '@/lib/seo';
import { getCatchRanking, type RankedCatch } from '@/lib/catch-votes';
import { monthKey } from '@/lib/video-month';
import CatchRanking from './CatchRanking';

export const metadata = publicMetadata('/catch-of-the-month', 'UAE Catch of the Month', 'See this month’s catches from UAE anglers and vote for the catch of the month.');
export const dynamic = 'force-dynamic';

export default async function CatchOfTheMonth() {
  let catches: RankedCatch[] = [], last: RankedCatch | null = null, failed = false;
  try { const [now, before] = await Promise.all([getCatchRanking(), getCatchRanking(-1)]); catches = now; last = before[0]?.likes > 0 ? before[0] : null; } catch { failed = true; }
  const { t, dir, locale } = await getT();
  return <main dir={dir} className="min-h-screen bg-[#f5f8f7] pb-20 pt-24 text-slate-900"><div className="coastal-wrap py-6">
    <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="coastal-eyebrow">{t('cotm.eyebrow')}</p><h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">{t('cotm.title')}</h1><p className="mt-4 max-w-xl text-slate-700">{t('cotm.intro', { month: monthLabel(monthKey(), locale) })}</p></div><div className="flex flex-wrap gap-3"><Link href="/log-catch" className="coastal-button">{t('cotm.post_catch')}</Link><Link href="/videos" className="coastal-button secondary">{t('cotm.video_month')}</Link></div></div>
    {last && <section aria-labelledby="last-winner" className="mt-8 flex items-center gap-4 rounded-2xl bg-[#112f3d] p-6 text-white"><Trophy size={30} className="shrink-0 text-[#e3c37a]" aria-hidden="true" /><div><h2 id="last-winner" className="text-sm font-semibold text-teal-100">{t('cotm.winner', { month: monthLabel(monthKey(new Date(), -1), locale) })}</h2><Link href={`/catches/${last.id}`} className="mt-1 block font-serif text-2xl underline-offset-4 hover:underline">{last.species}{last.weightKg ? `, ${last.weightKg} kg` : ''}</Link><p className="mt-1 text-sm text-slate-200">{last.angler} · {t(last.likes === 1 ? 'cotm.like_one' : 'cotm.likes', { n: last.likes })}</p></div></section>}
    {failed ? <p role="alert" className="mt-8 rounded-xl bg-white p-8">{t('cotm.load_failed')}</p> : <CatchRanking initial={catches} />}
  </div></main>;
}
