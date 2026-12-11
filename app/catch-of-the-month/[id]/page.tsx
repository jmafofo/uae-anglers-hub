import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { publicMetadata } from '@/lib/seo';
import { catchName, getCatch } from '@/lib/vote-items';
import CatchRanking from '../CatchRanking';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCatch((await params).id).catch(() => null);
  if (!c) return { title: 'Catch not found', robots: { index: false } };
  return publicMetadata(`/catch-of-the-month/${c.id}`, `${c.open ? 'Vote for' : 'See'} ${catchName(c)} by ${c.angler}`, c.open ? 'Like it on UAEAngler to make it catch of the month.' : 'A catch from the UAEAngler community.', `https://uaeangler.com/api/og/vote?kind=catch&id=${c.id}`);
}
export default async function CatchVotePage({ params }: Props) {
  const c = await getCatch((await params).id);
  if (!c) notFound();
  const { t, dir } = await getT();
  return <main dir={dir} className="min-h-screen bg-[#f5f8f7] pb-20 pt-24 text-slate-900"><div className="mx-auto max-w-2xl px-5 py-6">
    <p className="coastal-eyebrow">{t('cotm.title')}</p><h1 className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">{c.open ? t('cotm.vote_this') : t('cotm.vote_closed')}</h1>
    <CatchRanking initial={[c]} single closed={!c.open} />
    <Link href="/catch-of-the-month" className="mt-6 inline-block font-medium text-teal-800 underline underline-offset-4">{t('cotm.see_month')}</Link>
  </div></main>;
}
