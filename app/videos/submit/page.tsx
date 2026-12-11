import { publicMetadata } from '@/lib/seo';
import SubmitVideo from './SubmitVideo';
import { getT } from '@/lib/i18n/server';
export const metadata = publicMetadata('/videos/submit', 'Get Your Fishing Video Featured', 'Share your YouTube fishing video or channel with UAE anglers. Being featured is free.');
export default async function SubmitVideoPage() {
  const { t, dir } = await getT();
  return <main dir={dir} className="min-h-screen bg-[#f5f8f7] px-5 pb-20 pt-24 text-slate-900"><div className="mx-auto max-w-xl py-6">
    <p className="coastal-eyebrow">{t('videos.sub_eyebrow')}</p><h1 className="mt-3 font-serif text-4xl tracking-tight">{t('videos.sub_title')}</h1>
    <p className="mt-4 text-slate-700">{t('videos.sub_intro')}</p>
    <SubmitVideo />
  </div></main>;
}
