import { cookies, headers } from 'next/headers';
import { LOCALE_COOKIE, toLocale, translate, dirOf, type Locale } from './config';
import { loadMessages, english } from './messages';
import { PATH_LOCALE_HEADER, isPathLocale, type PathLocale } from './paths';

/** The language of an address like /ar/spots/x, set by the middleware; undefined at English addresses. */
export async function getPathLocale(): Promise<PathLocale | undefined> {
  const v = (await headers()).get(PATH_LOCALE_HEADER);
  return isPathLocale(v) ? v : undefined;
}

/** The language of the address if it has one, else the one chosen in the menu. */
export async function getLocale(): Promise<Locale> {
  return (await getPathLocale()) ?? toLocale((await cookies()).get(LOCALE_COOKIE)?.value);
}

/** For server components: const { t, dir } = await getT(); */
export async function getT() {
  const locale = await getLocale();
  const messages = await loadMessages(locale);
  return { locale, dir: dirOf(locale), t: (key: string, vars?: Record<string, string | number>) => translate(messages, english, key, vars) };
}
