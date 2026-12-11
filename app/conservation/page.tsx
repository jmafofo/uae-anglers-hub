import type { Metadata } from 'next';
import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { MapPin, CheckCircle, BookOpen } from 'lucide-react';
import { getT } from '@/lib/i18n/server';
import { rich } from '@/lib/i18n/rich';

export const metadata: Metadata = {
  title: 'Conservation: Fish UAE Waters Responsibly',
  description:
    'How to fish UAE waters responsibly: licences, protected species, marine reserves and careful release.',
  alternates: {
    canonical: 'https://uaeangler.com/conservation',
  },
};

/** Reserve names stay as written; emirate and description come from the phrase files. */
const RESERVES = [
  { key: 'marawah', name: 'Marawah Biosphere Reserve', emirate: 'Abu Dhabi' },
  { key: 'sir_bani_yas', name: 'Sir Bani Yas Island', emirate: 'Abu Dhabi' },
  { key: 'bu_tinnah', name: 'Bu Tinnah Shoals', emirate: 'Abu Dhabi' },
  { key: 'khor_kalba', name: 'Khor Kalba Mangrove Reserve', emirate: 'Sharjah' },
  { key: 'dibba', name: 'Dibba Marine Reserve', emirate: 'Fujairah' },
  { key: 'al_zorah', name: 'Al Zorah Nature Reserve', emirate: 'Ajman' },
];
const PRACTICES = ['release', 'hooks', 'fight', 'trace'];

export default async function ConservationPage() {
  const { t, dir } = await getT();
  return (
    <div dir={dir} className="min-h-screen">
      <PageHero eyebrow={t('conserve.eyebrow')} title={t('conserve.title')} intro={t('conserve.intro')} photo={{ src: '/strips/khor-kalba.jpg', alt: t('rules.photo_alt'), caption: t('rules.photo_caption') }} />

      <div className="max-w-4xl mx-auto px-4 pt-14 pb-16 space-y-14">
        <section>
          <h2 className="mb-4 font-serif text-3xl text-[#15313f]">{t('conserve.rules_title')}</h2>
          <p className="text-slate-700">{t('conserve.rules_text')}</p>
          <Link href="/regulations" className="coastal-button mt-5">{t('conserve.rules_link')}</Link>
        </section>

        {/* Marine Protected Areas */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-teal-800" />
            </div>
            <h2 className="text-2xl font-bold text-[#15313f]">{t('conserve.mpa_title')}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {RESERVES.map(({ key, name, emirate }) => (
              <div key={key} className="p-5 rounded-xl bg-white border border-slate-200">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-teal-800" />
                  <span className="text-xs text-teal-800">{emirate}</span>
                </div>
                <h3 className="font-semibold text-[#15313f] text-sm mb-2">{name}</h3>
                <p className="text-slate-600 text-xs leading-relaxed">{t(`conserve.mpa_${key}`)}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-slate-700">{t('conserve.mpa_note')}</p>
        </section>

        {/* Responsible Fishing Tips */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-teal-800" />
            </div>
            <h2 className="text-2xl font-bold text-[#15313f]">{t('conserve.practices_title')}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PRACTICES.map(p => (
              <div key={p} className="p-5 rounded-xl bg-white border border-slate-200">
                <h3 className="font-semibold text-[#15313f] mb-3">{t(`conserve.${p}_title`)}</h3>
                <ul className="space-y-1.5">
                  {[1, 2, 3, 4].map(n => (
                    <li key={n} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="text-teal-800 mt-0.5">·</span>
                      {t(`conserve.${p}_${n}`)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-4 font-serif text-3xl text-[#15313f]">{t('conserve.report_title')}</h2>
          <p className="text-slate-700">
            {rich(t('conserve.report_text'), { link: c => <a href="https://www.moccae.gov.ae" className="text-teal-800 underline">{c}</a> })}
          </p>
        </section>

        {/* CTA */}
        <section className="text-center py-8 border-t border-slate-200">
          <h2 className="text-2xl font-bold text-[#15313f] mb-3">{t('conserve.cta_title')}</h2>
          <p className="text-slate-600 mb-6">{t('conserve.cta_text')}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/species"
              className="inline-flex items-center gap-2 border border-slate-300 hover:border-teal-700 text-[#15313f] px-6 py-3 rounded-lg font-semibold transition-colors text-sm"
            >
              <BookOpen className="w-4 h-4" />
              {t('conserve.cta_species')}
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-6 py-3 rounded-lg font-semibold transition-colors text-sm"
            >
              {t('conserve.cta_join')}
            </Link>
          </div>
        </section>

      </div>
    </div>
  );
}
