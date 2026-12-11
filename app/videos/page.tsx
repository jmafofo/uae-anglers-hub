import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { publicMetadata } from '@/lib/seo';
import { getVideoRanking } from '@/lib/videos';
import { monthKey, monthName, winner, type RankedVideo } from '@/lib/video-month';
import VideoRanking from './VideoRanking';
import { getT } from '@/lib/i18n/server';
import { intlLocale } from '@/lib/i18n/config';

export const metadata = publicMetadata('/videos', 'UAE Fishing Videos of the Month', 'Watch fishing films from UAE anglers and vote for the video of the month.');
export const dynamic = 'force-dynamic';

export default async function VideosPage() {
  const { t, dir, locale } = await getT();
  const il = intlLocale(locale);
  let videos: RankedVideo[] = [], last: RankedVideo | null = null, failed = false;
  try { const [now, before] = await Promise.all([getVideoRanking(), getVideoRanking(-1)]); videos = now; last = winner(before); } catch { failed = true; }
  return <main dir={dir} className="min-h-screen bg-[#f5f8f7] pb-20 pt-24 text-slate-900"><div className="coastal-wrap py-6">
    <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="coastal-eyebrow">{t('videos.eyebrow')}</p><h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">{t('videos.title')}</h1><p className="mt-4 max-w-xl text-slate-700">{t('videos.intro', { month: monthName(monthKey(), il) })}</p></div><div className="flex flex-wrap gap-3"><Link href="/videos/submit" className="coastal-button">{t('videos.get_featured')}</Link><Link href="/catch-of-the-month" className="coastal-button secondary">{t('videos.cotm')}</Link></div></div>
    {last && <section aria-labelledby="last-winner" className="mt-8 flex items-center gap-4 rounded-2xl bg-[#112f3d] p-6 text-white"><Trophy size={30} className="shrink-0 text-[#e3c37a]" aria-hidden="true" /><div><h2 id="last-winner" className="text-sm font-semibold text-teal-100">{t('videos.winner', { month: monthName(monthKey(new Date(), -1), il) })}</h2><a href={`https://www.youtube.com/watch?v=${last.videoId}`} target="_blank" rel="noopener noreferrer" className="mt-1 block font-serif text-2xl underline-offset-4 hover:underline">{last.title}</a><p className="mt-1 text-sm text-slate-200">{last.creator} · {t(last.likes === 1 ? 'videos.likes_one' : 'videos.likes', { count: last.likes })}</p></div></section>}
    {failed ? <p role="alert" className="mt-8 rounded-xl bg-white p-8">{t('videos.load_failed')}</p> : <VideoRanking initial={videos} />}
  </div></main>;
}
