import Image from 'next/image';
import Link from 'next/link';
import { Camera, Navigation, Gauge, BookOpen, Smartphone } from 'lucide-react';

import { APP_STORE_URL, GOOGLE_PLAY_URL, PREMIUM_PRICE } from '@/lib/ocean-sentinel';
import { getT } from '@/lib/i18n/server';

// Texts are phrase keys, translated at render.
// Free features first; AI fish ID (Premium) last.
const points = [
  { icon: Navigation, text: 'band.point_nav' },
  { icon: Gauge, text: 'band.point_bite' },
  { icon: BookOpen, text: 'band.point_account' },
  { icon: Camera, text: 'band.point_photo' },
];

export async function OceanSentinelBand() {
  const { t } = await getT();
  return <section aria-labelledby="ocean-sentinel-heading" className="coastal-wrap coastal-section">
    <div className="grid overflow-hidden rounded-[2rem] border border-slate-200 bg-white lg:grid-cols-[1.05fr_1fr]">
      <div className="relative min-h-[260px] bg-slate-100">
        <Image src="/fish-species/commons/hammour.jpg" alt={t('band.photo_alt')} fill sizes="(max-width:1024px) 100vw, 50vw" className="object-cover" />
        <div className="absolute bottom-5 start-5 rounded-xl bg-white/95 px-4 py-3 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-teal-800">{t('band.identified')}</p>
          <p className="font-serif text-lg text-[#15313f]">Hammour</p>
          <p className="text-xs text-slate-500">Epinephelus coioides</p>
        </div>
      </div>
      <div className="p-8 sm:p-12">
        <p className="coastal-eyebrow">{t('band.eyebrow')}</p>
        <h2 id="ocean-sentinel-heading" className="coastal-heading mt-4">{t('band.title_1')}<br />{t('band.title_2')}</h2>
        <p className="mt-5 max-w-md leading-relaxed text-slate-600">{t('band.text')}</p>
        <ul className="mt-6 space-y-3">{points.map(({ icon: Icon, text }) => <li key={text} className="flex items-start gap-3 text-sm text-slate-700"><Icon size={20} strokeWidth={1.5} className="mt-0.5 shrink-0 text-teal-800" />{t(text)}</li>)}</ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/ocean-sentinel" className="coastal-button"><Smartphone size={18} />{t('band.get_app')}</Link>
          {APP_STORE_URL && <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-[#15313f] hover:bg-slate-50">App Store</a>}
          {GOOGLE_PLAY_URL && <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-[#15313f] hover:bg-slate-50">Google Play</a>}
        </div>
        <p className="mt-4 text-xs text-slate-500">{t('band.price_note', { price: PREMIUM_PRICE })}</p>
      </div>
    </div>
  </section>;
}
