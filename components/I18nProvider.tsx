'use client';
import { createContext, useContext, useMemo } from 'react';
import { dirOf, translate, type Locale, type Messages } from '@/lib/i18n/config';
import en from '@/locales/en.json';

type Ctx = { locale: Locale; messages: Messages };
const I18nContext = createContext<Ctx>({ locale: 'en', messages: {} });

export function I18nProvider({ locale, messages, children }: Ctx & { children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** For client components: const { t, dir, locale } = useT(); */
export function useT() {
  const { locale, messages } = useContext(I18nContext);
  return useMemo(() => ({
    locale,
    dir: dirOf(locale),
    t: (key: string, vars?: Record<string, string | number>) => translate(messages, en as Messages, key, vars),
  }), [locale, messages]);
}
