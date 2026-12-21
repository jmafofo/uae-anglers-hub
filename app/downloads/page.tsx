import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, Smartphone, Apple, Check, ShieldCheck } from 'lucide-react';
import { ANDROID_APK_URL, APP_STORE_URL, GOOGLE_PLAY_URL, ANDROID_VERSION, ANDROID_SIZE, ANDROID_WHATS_NEW, PREMIUM_PRICE, PREMIUM_YEARLY_PRICE } from '@/lib/ocean-sentinel';
import { getT } from '@/lib/i18n/server';

export const metadata: Metadata = {
  title: 'Downloads — Ocean Sentinel app for UAE anglers',
  description: 'Download Ocean Sentinel, the free UAEAngler phone app: fishing spots with directions, the fish biting index, go fishing alerts, catch log and AI fish identification.',
  alternates: { canonical: 'https://uaeangler.com/downloads' },
};

// Install steps, as phrase keys.
const steps = ['downloads.step_1', 'downloads.step_2', 'downloads.step_3', 'downloads.step_4'];

export default async function DownloadsPage() {
  const { t, dir } = await getT();
  const android = GOOGLE_PLAY_URL || ANDROID_APK_URL;
  return (
    <main dir={dir} className="coastal-wrap pt-28 pb-20">
      <p className="coastal-eyebrow">{t('downloads.eyebrow')}</p>
      <h1 className="coastal-heading mt-3">{t('downloads.title')}</h1>
      <p className="mt-4 max-w-2xl text-slate-600 leading-relaxed">
        {t('downloads.intro')}
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-7" aria-labelledby="android-heading">
          <div className="flex items-center gap-3"><Smartphone className="text-teal-800" size={24} /><h2 id="android-heading" className="text-xl font-semibold text-[#15313f]">{t('downloads.android_heading')}</h2></div>
          <p className="mt-2 text-sm text-slate-600">{GOOGLE_PLAY_URL ? t('downloads.version_play', { version: ANDROID_VERSION }) : t('downloads.version_direct', { version: ANDROID_VERSION, size: ANDROID_SIZE })}</p>
          <a href={android} target="_blank" rel="noopener noreferrer" className="coastal-button mt-6 inline-flex"><Download size={18} />{t('downloads.android_button')}</a>
          <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-slate-600">{t('downloads.whats_new')}</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">{ANDROID_WHATS_NEW.map(k => <li key={k} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-teal-800" />{t(k)}</li>)}</ul>
          {!GOOGLE_PLAY_URL && <>
            <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-slate-600">{t('downloads.how_to_install')}</h3>
            <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm text-slate-700">{steps.map(s => <li key={s}>{t(s)}</li>)}</ol>
            <p className="mt-4 flex gap-2 text-xs text-slate-500"><ShieldCheck size={14} className="mt-0.5 shrink-0" />{t('downloads.update_note')}</p>
          </>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-7" aria-labelledby="ios-heading">
          <div className="flex items-center gap-3"><Apple className="text-teal-800" size={24} /><h2 id="ios-heading" className="text-xl font-semibold text-[#15313f]">{t('downloads.ios_heading')}</h2></div>
          {APP_STORE_URL
            ? <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="coastal-button mt-6 inline-flex"><Download size={18} />{t('downloads.ios_button')}</a>
            : <p className="mt-4 text-sm text-slate-600">{t('downloads.ios_soon')}</p>}
          <div className="mt-8 rounded-xl bg-[#f1f6f5] p-5">
            <p className="text-sm font-semibold text-[#15313f]">{t('downloads.premium_heading', { monthly: PREMIUM_PRICE, yearly: PREMIUM_YEARLY_PRICE })}</p>
            <p className="mt-1 text-sm text-slate-600">{t('downloads.premium_text')}</p>
            <Link href="/ocean-sentinel#pricing" className="mt-3 inline-block text-sm font-semibold text-teal-800 underline">{t('downloads.see_premium')}</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
