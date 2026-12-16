import type { Metadata } from 'next';
import Link from 'next/link';
import RichText from '@/components/RichText';
import { getT } from '@/lib/i18n/server';
import { intlLocale } from '@/lib/i18n/config';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for UAE Anglers Hub and Ocean Sentinel.',
};

export default async function PrivacyPolicyPage() {
  const { t, dir, locale } = await getT();
  const fmt = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric' });
  const date = fmt.format(new Date(2026, 4, 2));
  const updated = fmt.format(new Date(2026, 11, 17));
  return (
    <div dir={dir} className="min-h-screen bg-[#f5f8f7] text-[#15313f]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="mb-10">
          <Link
            href="/"
            className="text-teal-800 hover:text-teal-800 text-sm font-medium transition-colors"
          >
            <span className="rtl:hidden">&larr;</span><span className="hidden rtl:inline">&rarr;</span> {t('legal.back_home')}
          </Link>
          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-[#15313f] mt-6 mb-2">
            {t('privacy.title')}
          </h1>
          <p className="text-slate-600">UAE Anglers Hub &middot; Ocean Sentinel</p>
          {locale !== 'en' && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{t('legal.english_governs')}</p>}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 mb-10">
          <p className="text-slate-700 text-sm">
            <strong className="text-[#15313f]">{t('legal.effective')}</strong> {date}
          </p>
          <p className="text-slate-700 text-sm mt-1">
            <strong className="text-[#15313f]">{t('legal.updated')}</strong> {updated}
          </p>
        </div>

        <div className="prose prose-gray max-w-none">
          <p className="text-slate-700 leading-relaxed"><RichText text={t('privacy.b01')} /></p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b02')}</h2>

          <h3 className="text-lg font-semibold text-[#15313f] mt-6 mb-2">{t('privacy.b03')}</h3>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li><RichText text={t('privacy.b04')} /></li>
            <li><RichText text={t('privacy.b05')} /></li>
            <li><RichText text={t('privacy.b06')} /></li>
          </ul>

          <h3 className="text-lg font-semibold text-[#15313f] mt-6 mb-2">{t('privacy.b07')}</h3>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('privacy.b08')}</li>
            <li>{t('privacy.b09')}</li>
            <li>{t('privacy.b10')}</li>
            <li><RichText text={t('privacy.b48')} /></li>
          </ul>

          <h3 className="text-lg font-semibold text-[#15313f] mt-6 mb-2">{t('privacy.b11')}</h3>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li><RichText text={t('privacy.b12')} /></li>
            <li><RichText text={t('privacy.b13')} /></li>
          </ul>

          <h3 className="text-lg font-semibold text-[#15313f] mt-6 mb-2">{t('privacy.b14')}</h3>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('privacy.b15')}</li>
            <li>{t('privacy.b16')}</li>
          </ul>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b17')}</h2>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('privacy.b18')}</li>
            <li>{t('privacy.b19')}</li>
            <li>{t('privacy.b20')}</li>
            <li>{t('privacy.b21')}</li>
            <li>{t('privacy.b22')}</li>
            <li>{t('privacy.b23')}</li>
          </ul>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b24')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('privacy.b25')}</p>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li><RichText text={t('privacy.b26')} /></li>
            <li><RichText text={t('privacy.b49')} /></li>
            <li><RichText text={t('privacy.b27')} /></li>
            <li><RichText text={t('privacy.b28')} /></li>
            <li><RichText text={t('privacy.b29')} /></li>
          </ul>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b30')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('privacy.b31')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b32')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('privacy.b33')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b34')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('privacy.b35')}</p>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('privacy.b36')}</li>
            <li>{t('privacy.b37')}</li>
            <li>{t('privacy.b38')}</li>
            <li>{t('privacy.b39')}</li>
          </ul>
          <p className="text-slate-700 leading-relaxed mt-4"><RichText text={t('privacy.b40')} /></p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b41')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('privacy.b42')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b43')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('privacy.b44')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b45')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('privacy.b46')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('privacy.b47')}</h2>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <p className="text-slate-700 leading-relaxed">
              <strong className="text-[#15313f]">Black Pearl FZE LLC</strong><br />
              BC-890129, 26th Floor, Amber Gem Tower<br />
              Sheikh Khalifa Street, Ajman, United Arab Emirates<br />
              {t('legal.email')} <a href="mailto:info@uaeangler.com" className="text-teal-800 hover:text-teal-800">info@uaeangler.com</a><br />
              {t('legal.phone')} <span dir="ltr">+971 52 554 3544</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
