/**
 * Languages with their own web addresses (/ar/spots/…), so search engines can find and list them.
 * The others are still chosen in the menu and kept in the cookie, at the English addresses.
 * Add a language here only once its pages are fully translated and checked.
 */
import type { Locale } from './config';

export const PATH_LOCALES = ['ar'] as const satisfies readonly Locale[];
export type PathLocale = (typeof PATH_LOCALES)[number];
export const isPathLocale = (l: string | null | undefined): l is PathLocale => (PATH_LOCALES as readonly string[]).includes(l ?? '');

/** Request header the middleware sets when a page was opened at a language address. */
export const PATH_LOCALE_HEADER = 'x-uaea-path-locale';

/** Pages translated in full, which have a language address: the home page, the spot guide, species and licence pages. */
export function hasLocalePath(path: string): boolean {
  if (path === '/' || path === '/spots' || path === '/species' || path === '/fishing-licence') return true;
  const m = path.match(/^\/(spots|species|fishing)\/([^/]+)$/);
  if (!m) return false;
  return !(m[1] === 'spots' && (m[2] === 'map' || m[2] === 'suggest')) && !(m[1] === 'species' && m[2] === 'photo-credits');
}

/** The address of a page in a language: /ar/spots/x for Arabic, /spots/x for English and cookie-only languages. */
export function localePath(path: string, locale: string): string {
  if (!isPathLocale(locale) || !hasLocalePath(path)) return path;
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

/** Splits /ar/spots/x into ['ar', '/spots/x']; English addresses give [undefined, path]. */
export function splitLocalePath(pathname: string): [PathLocale | undefined, string] {
  const m = pathname.match(/^\/([a-z]{2})(\/.*)?$/);
  if (m && isPathLocale(m[1])) return [m[1], m[2] || '/'];
  return [undefined, pathname];
}
