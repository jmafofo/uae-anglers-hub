/** Website languages: the same 11 as the Ocean Sentinel app. Chosen in the menu, kept in the NEXT_LOCALE cookie. */
export const locales = ['en', 'ar', 'hi', 'ur', 'ml', 'bn', 'ta', 'tl', 'ru', 'zh', 'fa'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';
export const LOCALE_COOKIE = 'NEXT_LOCALE';

export const localeLabels: Record<Locale, string> = {
  en: 'English', ar: 'العربية', hi: 'हिन्दी', ur: 'اردو', ml: 'മലയാളം', bn: 'বাংলা',
  ta: 'தமிழ்', tl: 'Filipino', ru: 'Русский', zh: '中文', fa: 'فارسی',
};
export const localeEnglish: Record<Locale, string> = {
  en: 'English', ar: 'Arabic', hi: 'Hindi', ur: 'Urdu', ml: 'Malayalam', bn: 'Bengali',
  ta: 'Tamil', tl: 'Filipino', ru: 'Russian', zh: 'Chinese', fa: 'Persian',
};
const RTL: Locale[] = ['ar', 'ur', 'fa'];
export const isRtl = (l: Locale) => RTL.includes(l);
export const dirOf = (l: Locale): 'rtl' | 'ltr' => (isRtl(l) ? 'rtl' : 'ltr');
export const toLocale = (v: string | null | undefined): Locale => (locales as readonly string[]).includes(v ?? '') ? (v as Locale) : defaultLocale;

/** Locale tag for Intl date and number formatting. */
export const intlLocale = (l: Locale) => (l === 'en' ? 'en-GB' : l === 'tl' ? 'fil' : l === 'zh' ? 'zh-CN' : l);

export type Messages = Record<string, string>;
/** The phrase in the chosen language, English if not translated yet; {name} placeholders filled. */
export function translate(messages: Messages, fallback: Messages, key: string, vars?: Record<string, string | number>): string {
  const s = messages[key] ?? fallback[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
