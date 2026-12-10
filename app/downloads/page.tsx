import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, Smartphone, Apple, Check, ShieldCheck } from 'lucide-react';
import { ANDROID_APK_URL, APP_STORE_URL, GOOGLE_PLAY_URL, ANDROID_VERSION, ANDROID_SIZE, ANDROID_WHATS_NEW, PREMIUM_PRICE, PREMIUM_YEARLY_PRICE } from '@/lib/ocean-sentinel';

export const metadata: Metadata = {
  title: 'Downloads — Ocean Sentinel app for UAE anglers',
  description: 'Download Ocean Sentinel, the free UAEAngler phone app: fishing spots with directions, the fish biting index, go fishing alerts, catch log and AI fish identification.',
  alternates: { canonical: 'https://uaeangler.com/downloads' },
};

const steps = [
  'Tap “Download for Android” on your phone.',
  'Open the downloaded file. If Android asks, allow installs from your browser.',
  'Open Ocean Sentinel and sign in with your UAEAngler account.',
  'Allow notifications so your go fishing alerts can reach you.',
];

export default function DownloadsPage() {
  const android = GOOGLE_PLAY_URL || ANDROID_APK_URL;
  return (
    <main className="coastal-wrap pt-28 pb-20">
      <p className="coastal-eyebrow">Downloads</p>
      <h1 className="coastal-heading mt-3">Take UAEAngler to the water.</h1>
      <p className="mt-4 max-w-2xl text-slate-600 leading-relaxed">
        Ocean Sentinel is our free phone app. Find spots and get directions, see the best time to fish, get alerts before a good day, and log your catches to the same account as this website.
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-7" aria-labelledby="android-heading">
          <div className="flex items-center gap-3"><Smartphone className="text-teal-800" size={24} /><h2 id="android-heading" className="text-xl font-semibold text-[#15313f]">Ocean Sentinel for Android</h2></div>
          <p className="mt-2 text-sm text-slate-600">Version {ANDROID_VERSION}{GOOGLE_PLAY_URL ? ' · Google Play' : ` · ${ANDROID_SIZE} · direct download`}</p>
          <a href={android} target="_blank" rel="noopener noreferrer" className="coastal-button mt-6 inline-flex"><Download size={18} />Download for Android</a>
          <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-slate-600">What’s new</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">{ANDROID_WHATS_NEW.map(t => <li key={t} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-teal-800" />{t}</li>)}</ul>
          {!GOOGLE_PLAY_URL && <>
            <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-slate-600">How to install</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">{steps.map(s => <li key={s}>{s}</li>)}</ol>
            <p className="mt-4 flex gap-2 text-xs text-slate-500"><ShieldCheck size={14} className="mt-0.5 shrink-0" />Already have the app? Install this version over it. Your account and catches stay as they are.</p>
          </>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-7" aria-labelledby="ios-heading">
          <div className="flex items-center gap-3"><Apple className="text-teal-800" size={24} /><h2 id="ios-heading" className="text-xl font-semibold text-[#15313f]">Ocean Sentinel for iPhone</h2></div>
          {APP_STORE_URL
            ? <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="coastal-button mt-6 inline-flex"><Download size={18} />Get it on the App Store</a>
            : <p className="mt-4 text-sm text-slate-600">Coming to the App Store soon. The Android download does not install on iPhone. Until then, everything in the app is also here on uaeangler.com, on the same account.</p>}
          <div className="mt-8 rounded-xl bg-[#f1f6f5] p-5">
            <p className="text-sm font-semibold text-[#15313f]">Premium, {PREMIUM_PRICE} or {PREMIUM_YEARLY_PRICE}</p>
            <p className="mt-1 text-sm text-slate-600">AI fish identification, the fishing assistant and AI water checks. Pay here on the website and Premium switches on in the app straight away.</p>
            <Link href="/ocean-sentinel#pricing" className="mt-3 inline-block text-sm font-semibold text-teal-800 underline">See Premium</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
