import type { Metadata } from 'next';
import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { getT } from '@/lib/i18n/server';
import { rich } from '@/lib/i18n/rich';

export const metadata: Metadata = {
  title: 'About UAEAngler',
  description:
    'Learn about UAEAngler, the UAE fishing community built to share marine data, conservation insights, and verified fishing information.',
  alternates: {
    canonical: 'https://uaeangler.com/about',
  },
};

export default async function AboutPage() {
  const { t, dir } = await getT();
  const b = (c: string) => <strong className="text-[#15313f]">{c}</strong>;
  const P = ({ k, top }: { k: string; top?: boolean }) => <p className={`text-slate-700 leading-relaxed${top ? ' mt-4' : ''}`}>{rich(t(k), { b })}</p>;
  const H = ({ k }: { k: string }) => <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t(k)}</h2>;
  return (
    <div dir={dir} className="min-h-screen bg-[#f5f8f7] text-[#15313f]">
      <PageHero eyebrow={t('about.eyebrow')} title={t('about.title')} intro={t('about.intro')} photo={{ src: '/strips/flamingo-beach.jpg', alt: t('about.photo_alt'), caption: t('about.photo_caption') }} />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="prose prose-gray max-w-none">
          <P k="about.p_lead" />
          <H k="about.why_title" />
          <P k="about.why_1" />
          <P k="about.why_2" top />
          <H k="about.who_title" />
          <P k="about.who_1" />
          <H k="about.data_title" />
          <P k="about.data_1" />
          <P k="about.data_2" top />
          <H k="about.community_title" />
          <P k="about.community_1" />
          <P k="about.community_2" top />
          <H k="about.operator_title" />
          <P k="about.operator_1" />
        </div>
      </div>
    </div>
  );
}
