import type { Locale, Messages } from './config';
import en from '@/locales/en.json';

/** Loads one language's phrases on the server. English is bundled as the fallback. */
export async function loadMessages(locale: Locale): Promise<Messages> {
  if (locale === 'en') return en as Messages;
  try { return (await import(`@/locales/${locale}.json`)).default as Messages; } catch { return {}; }
}
export const english = en as Messages;
