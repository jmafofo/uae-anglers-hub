import type { Metadata } from 'next';
import Link from 'next/link';
import { getT } from '@/lib/i18n/server';
import { rich } from '@/lib/i18n/rich';

export const metadata: Metadata = {
  title: 'Editorial Policy',
  description:
    'How UAE Anglers Hub sources, fact-checks, and updates fishing spots, species, regulations, and user-generated content.',
  alternates: {
    canonical: 'https://uaeangler.com/editorial-policy',
  },
};

const SECTIONS = ['spots', 'species', 'regulations', 'catch', 'facts'] as const;

export default async function EditorialPolicyPage() {
  const { t, dir } = await getT();
  const H = ({ k }: { k: string }) => <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t(k)}</h2>;
  const P = ({ k }: { k: string }) => <p className="text-slate-700 leading-relaxed">{t(k)}</p>;
  return (
    <div dir={dir} className="min-h-screen bg-[#f5f8f7] text-[#15313f]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="mb-10">
          <Link
            href="/"
            className="text-teal-800 hover:text-teal-800 text-sm font-medium transition-colors"
          >
            <span className="inline-block rtl:rotate-180">&larr;</span> {t('editorial.back')}
          </Link>
          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-[#15313f] mt-6 mb-2">
            {t('editorial.title')}
          </h1>
          <p className="text-slate-600">{t('editorial.subtitle')}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 mb-10">
          <p className="text-slate-700 text-sm">
            <strong className="text-[#15313f]">{t('editorial.effective')}</strong> {t('editorial.date')}
          </p>
          <p className="text-slate-700 text-sm mt-1">
            <strong className="text-[#15313f]">{t('editorial.updated')}</strong> {t('editorial.date')}
          </p>
        </div>

        <div className="prose prose-gray max-w-none">
          <P k="editorial.intro" />

          {SECTIONS.map(s => <div key={s}><H k={`editorial.${s}_title`} /><P k={`editorial.${s}_text`} /></div>)}

          <H k="editorial.ugc_title" />
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            {[1, 2, 3, 4].map(n => <li key={n}>{t(`editorial.ugc_${n}`)}</li>)}
          </ul>

          <H k="editorial.ads_title" />
          <P k="editorial.ads_text" />

          <H k="editorial.contact_title" />
          <p className="text-slate-700 leading-relaxed">
            {rich(t('editorial.contact_text', { email: '<mail>info@uaeangler.com</mail>' }), {
              mail: c => <a href="mailto:info@uaeangler.com" className="text-teal-800 hover:text-teal-800 transition-colors" dir="ltr">{c}</a>,
            })}
          </p>
        </div>
      </div>
    </div>
  );
}
