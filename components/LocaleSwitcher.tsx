'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Globe } from 'lucide-react';
import { locales, localeLabels, localeEnglish, LOCALE_COOKIE, type Locale } from '@/lib/i18n/config';
import { useT } from '@/components/I18nProvider';
import { localePath, splitLocalePath } from '@/lib/i18n/paths';

/** Language menu: every language in its own script, the English name under it. */
export default function LocaleSwitcher() {
  const { locale: current, t } = useT();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  function choose(locale: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${locale}; max-age=${365 * 86400}; path=/; SameSite=Lax`;
    setOpen(false);
    // Move to the page's address in the new language (/ar/spots/x, or /spots/x for English and
    // languages without their own addresses); stay put when that is this address.
    const [, path] = splitLocalePath(window.location.pathname);
    const next = localePath(path, locale);
    if (next !== window.location.pathname) window.location.assign(next + window.location.search + window.location.hash);
    else router.refresh();
  }

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-sm text-slate-600 hover:text-teal-800 hover:bg-teal-50 transition-colors"
        aria-label={t('lang.choose')}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <Globe className="w-3.5 h-3.5" />
        <span>{localeLabels[current]}</span>
      </button>

      {open && (
        <div role="listbox" aria-label={t('lang.choose')} className="absolute end-0 mt-1 w-52 max-h-[70vh] overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg z-50 py-1">
          {locales.map((locale) => (
            <button
              key={locale}
              role="option"
              aria-selected={locale === current}
              lang={locale}
              onClick={() => choose(locale)}
              className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-start transition-colors ${locale === current ? 'bg-teal-500/10' : 'hover:bg-slate-100'}`}
            >
              <span>
                <span className="block text-sm font-medium text-[#15313f]">{localeLabels[locale]}</span>
                {locale !== 'en' && <span className="block text-xs text-slate-500" lang="en">{localeEnglish[locale]}</span>}
              </span>
              {locale === current && <Check className="h-4 w-4 text-teal-800" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
