import type { Metadata } from 'next';
import Link from 'next/link';
import ContactForm from './ContactForm';
import { getT } from '@/lib/i18n/server';

export const metadata: Metadata = {
  title: 'Contact UAEAngler',
  description:
    'Get in touch with UAEAngler for general enquiries, press, partnerships, and support.',
  alternates: {
    canonical: 'https://uaeangler.com/contact',
  },
};

export default async function ContactPage() {
  const { t, dir } = await getT();
  const mail = (addr: string) => <a href={`mailto:${addr}`} className="text-teal-800 hover:text-teal-800 transition-colors" dir="ltr">{addr}</a>;
  const channels = [
    { k: 'general', addr: 'info@uaeangler.com' },
    { k: 'press', addr: 'press@uaeangler.com' },
    { k: 'partners', addr: 'partnerships@uaeangler.com' },
  ];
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
          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-[#15313f] mt-6 mb-2">{t('contact.title')}</h1>
          <p className="text-slate-600">{t('contact.subtitle')}</p>
        </div>

        <div className="prose prose-gray max-w-none">
          <p className="text-slate-700 leading-relaxed">{t('contact.intro')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('contact.reach_title')}</h2>
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            {channels.map(c => (
              <div key={c.k}>
                <p className="text-[#15313f] font-semibold">{t(`contact.${c.k}_title`)}</p>
                <p className="text-slate-700 text-sm">{t(`contact.${c.k}_text`)} {mail(c.addr)}</p>
              </div>
            ))}
            <div>
              <p className="text-[#15313f] font-semibold">{t('contact.postal_title')}</p>
              <p className="text-slate-700 text-sm" dir="ltr">
                Black Pearl FZE LLC
                <br />
                BC-890129, 26th Floor, Amber Gem Tower
                <br />
                Sheikh Khalifa Street, Ajman, United Arab Emirates
              </p>
            </div>
          </div>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('contact.times_title')}</h2>
          <ul className="space-y-2 text-slate-700 list-disc ps-5">
            <li>{t('contact.times_1')}</li>
            <li>{t('contact.times_2')}</li>
            <li>{t('contact.times_3')}</li>
          </ul>
          <p className="text-slate-700 leading-relaxed mt-4">{t('contact.week')}</p>
          <p className="text-slate-700 leading-relaxed mt-4">{t('contact.forum')}</p>

          <h2 className="text-xl font-bold text-[#15313f] mt-10 mb-4">{t('contact.form_title')}</h2>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
