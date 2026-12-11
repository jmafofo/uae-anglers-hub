import { intlLocale, type Locale } from './config';

/** Minutes, hours, days since iso — the parts both helpers share. */
function since(iso: string, now = Date.now()) {
  const m = Math.floor((now - new Date(iso).getTime()) / 60000);
  const h = Math.floor(m / 60);
  return { m, h, d: Math.floor(h / 24) };
}

function rtf(locale: Locale, style: 'narrow' | 'short') {
  return new Intl.RelativeTimeFormat(intlLocale(locale), { style, numeric: 'auto' });
}

/** Compact age for cards and lists. English keeps its look ('now', '5m', '3h', '2d'); other languages use their own short form. Past maxDays it shows a short date. */
export function shortAgo(iso: string, locale: Locale, maxDays = Infinity, now?: number): string {
  const { m, h, d } = since(iso, now);
  if (d >= maxDays) return new Date(iso).toLocaleDateString(locale === 'en' ? 'en-AE' : intlLocale(locale), { day: 'numeric', month: 'short' });
  if (locale === 'en') return m < 1 ? 'now' : m < 60 ? `${m}m` : h < 24 ? `${h}h` : `${d}d`;
  const f = rtf(locale, 'narrow');
  return m < 1 ? f.format(0, 'second') : m < 60 ? f.format(-m, 'minute') : h < 24 ? f.format(-h, 'hour') : f.format(-d, 'day');
}

/** Age written out ('just now', '5m ago', '3h ago', '2d ago' in English). */
export function longAgo(iso: string, locale: Locale, now?: number): string {
  const { m, h, d } = since(iso, now);
  if (locale === 'en') return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : h < 24 ? `${h}h ago` : `${d}d ago`;
  const f = rtf(locale, 'short');
  return m < 1 ? f.format(0, 'second') : m < 60 ? f.format(-m, 'minute') : h < 24 ? f.format(-h, 'hour') : f.format(-d, 'day');
}

/** A date (and optional time) in the reader's language. */
export function formatDate(value: string | number | Date, locale: Locale, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }, englishTag = 'en-AE'): string {
  return new Date(value).toLocaleDateString(locale === 'en' ? englishTag : intlLocale(locale), opts);
}

/** "December 2026" for a month key (YYYY-MM-01) in the reader's language. */
export function monthLabel(key: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : intlLocale(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`));
}

/** "Thu 11 Dec" for a day (YYYY-MM-DD) in the reader's language. */
export function dayLabel(d: string, locale: Locale): string {
  return new Date(d).toLocaleDateString(locale === 'en' ? 'en-GB' : intlLocale(locale), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
}
