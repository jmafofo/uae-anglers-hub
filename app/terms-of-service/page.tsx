import type { Metadata } from 'next';
import Link from 'next/link';
import RichText from '@/components/RichText';
import { getT } from '@/lib/i18n/server';
import { intlLocale } from '@/lib/i18n/config';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of Service for UAE Anglers Hub and Ocean Sentinel.',
};

export default async function TermsOfServicePage() {
  const { t, dir, locale } = await getT();
  const date = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(2026, 4, 2));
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
            {t('terms.title')}
          </h1>
          <p className="text-slate-600">UAE Anglers Hub &middot; Ocean Sentinel</p>
          {locale !== 'en' && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{t('legal.english_governs')}</p>}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 mb-10">
          <p className="text-slate-700 text-sm">
            <strong className="text-[#15313f]">{t('legal.effective')}</strong> {date}
          </p>
          <p className="text-slate-700 text-sm mt-1">
            <strong className="text-[#15313f]">{t('legal.updated')}</strong> {date}
          </p>
        </div>

        <div className="prose prose-gray max-w-none">
          <p className="text-slate-700 leading-relaxed"><RichText text={t('terms.b01')} /></p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b02')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b03')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b04')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b05')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b06')}</h2>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('terms.b07')}</li>
            <li>{t('terms.b08')}</li>
            <li>{t('terms.b09')}</li>
            <li>{t('terms.b10')}</li>
          </ul>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b11')}</h2>
          <h3 className="text-lg font-semibold text-[#15313f] mt-6 mb-2">{t('terms.b12')}</h3>
          <p className="text-slate-700 leading-relaxed">{t('terms.b13')}</p>

          <h3 className="text-lg font-semibold text-[#15313f] mt-6 mb-2">{t('terms.b14')}</h3>
          <p className="text-slate-700 leading-relaxed">{t('terms.b15')}</p>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('terms.b16')}</li>
            <li>{t('terms.b17')}</li>
            <li>{t('terms.b18')}</li>
            <li>{t('terms.b19')}</li>
            <li>{t('terms.b20')}</li>
          </ul>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b21')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b22')}</p>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('terms.b23')}</li>
            <li>{t('terms.b24')}</li>
            <li>{t('terms.b25')}</li>
            <li>{t('terms.b26')}</li>
            <li>{t('terms.b27')}</li>
          </ul>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b28')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b29')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b30')}</h2>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('terms.b31')}</li>
            <li>{t('terms.b32')}</li>
            <li>{t('terms.b33')}</li>
            <li>{t('terms.b34')}</li>
          </ul>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b35')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b36')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b37')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b38')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b39')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b40')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b41')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b42')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b43')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b44')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b45')}</h2>
          <p className="text-slate-700 leading-relaxed">{t('terms.b46')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('terms.b47')}</h2>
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
