import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { publicMetadata } from '@/lib/seo';
import { getVideo } from '@/lib/vote-items';
import VideoRanking from '../VideoRanking';
import { getT } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await getVideo((await params).id).catch(() => null);
  if (!v) return { title: 'Video not found', robots: { index: false } };
  return publicMetadata(`/videos/${v.id}`, `Vote for ${v.title}`, `A fishing film by ${v.creator}. Like it on UAEAngler to make it video of the month.`, `https://uaeangler.com/api/og/vote?kind=video&id=${v.id}`);
}
export default async function VideoPage({ params }: Props) {
  const v = await getVideo((await params).id);
  if (!v) notFound();
  const { t, dir } = await getT();
  return <main dir={dir} className="min-h-screen bg-[#f5f8f7] pb-20 pt-24 text-slate-900"><div className="mx-auto max-w-2xl px-5 py-6">
    <p className="coastal-eyebrow">{t('videos.title')}</p><h1 className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">{t('videos.vote_this')}</h1>
    <VideoRanking initial={[v]} single />
    <Link href="/videos" className="mt-6 inline-block font-medium text-teal-800 underline underline-offset-4">{t('videos.see_all')}</Link>
  </div></main>;
}
