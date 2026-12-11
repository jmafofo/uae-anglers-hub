import { cookies } from 'next/headers';
import { LOCALE_COOKIE, toLocale, translate, dirOf, type Locale } from './config';
import { loadMessages, english } from './messages';

export async function getLocale(): Promise<Locale> {
  return toLocale((await cookies()).get(LOCALE_COOKIE)?.value);
}

/** For server components: const { t, dir } = await getT(); */
export async function getT() {
  const locale = await getLocale();
  const messages = await loadMessages(locale);
  return { locale, dir: dirOf(locale), t: (key: string, vars?: Record<string, string | number>) => translate(messages, english, key, vars) };
}
