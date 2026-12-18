'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Navigation, Smartphone, X } from 'lucide-react';
import { useT } from '@/components/I18nProvider';
import { APP_STORE_URL, GOOGLE_PLAY_URL, ANDROID_APK_URL } from '@/lib/ocean-sentinel';

/**
 * "Navigate" opens a note that sends people to the Ocean Sentinel app, where the
 * GPS guide to the spot lives. While the app is not on every store, the note
 * keeps a plain Google Maps link at the bottom so nobody is left without directions.
 */
export default function NavigateNote({ name, slug, latitude, longitude, compact = false }: { name: string; slug?: string; latitude: number; longitude: number; compact?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<'android' | 'ios' | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    setPlatform(/Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : null);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  const android = GOOGLE_PLAY_URL || ANDROID_APK_URL;
  // Opens the spot in the app if it is installed. On Android the intent link falls back to the app page when it is not.
  // iPhones get no fallback (the browser shows an error when the app is missing), so the button waits for the App Store listing.
  const appLink = !slug || !platform || (platform === 'ios' && !APP_STORE_URL) ? null
    : platform === 'android'
      ? `intent://spot/${slug}#Intent;scheme=com.oceansentinel.app;package=com.oceansentinel.app;S.browser_fallback_url=${encodeURIComponent('https://uaeangler.com/ocean-sentinel')};end`
      : `com.oceansentinel.app://spot/${slug}`;
  const btn = compact
    ? 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-[#cbd5dc] px-4 text-sm font-semibold text-[#18333f] transition-colors hover:bg-[#eaf1f2]'
    : 'flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold transition-colors';
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn}>
        <Navigation className="w-4 h-4" />{t('nav.button')}
      </button>
      {open && (
        <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="nav-note-title" className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl text-start" onClick={e => e.stopPropagation()}>
            <button type="button" onClick={() => setOpen(false)} aria-label={t('nav.close')} className="absolute top-3 end-3 rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="w-4 h-4" /></button>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e4eceb]"><Smartphone className="h-5 w-5 text-teal-800" /></div>
            <h2 id="nav-note-title" className="mt-3 font-serif text-xl text-[#15313f]">{t('nav.title')}</h2>
            <p className="mt-2 text-sm text-slate-700">{t('nav.body', { name })}</p>
            {appLink && <a href={appLink} className="mt-4 flex items-center justify-center gap-2 rounded-lg border-2 border-[#23675e] px-4 py-2.5 text-sm font-semibold text-[#23675e] hover:bg-[#eaf1f2]"><Navigation className="w-4 h-4" />{t('nav.open_app')}</a>}
            <div className="mt-4 flex flex-wrap gap-2">
              {APP_STORE_URL && platform !== 'android' && <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#23675e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#174e47]">{t('os.download_on')} App Store</a>}
              {platform !== 'ios' && <a href={android} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#23675e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#174e47]">{GOOGLE_PLAY_URL ? `${t('os.get_it_on')} Google Play` : `${t('os.download_for')} Android`}</a>}
              <Link href="/ocean-sentinel" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-teal-700">{t('nav.more')}</Link>
            </div>
            <p className="mt-5 border-t border-slate-200 pt-3 text-xs text-slate-500">
              <a href={maps} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-700">{t('nav.continue_maps')}</a>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
