/**
 * Server-only metadata for pages that have language addresses (/ar/…): the canonical address of the
 * language being shown, and hreflang links to every language version of the page.
 */
import type { Metadata } from 'next';
import { publicMetadata, SITE_URL } from './seo';
import { getLocale, getPathLocale } from './i18n/server';
import { PATH_LOCALES, hasLocalePath, localePath } from './i18n/paths';

const abs = (path: string) => new URL(path, SITE_URL).href;

/** Canonical and hreflang. `translated` false: the page exists only in English (e.g. an angler's spot with no translation). */
export async function localeAlternates(path: string, translated = true): Promise<NonNullable<Metadata['alternates']>> {
  const en = abs(path);
  if (!translated || !hasLocalePath(path)) return { canonical: en };
  const pathLocale = await getPathLocale();
  const languages: Record<string, string> = { en };
  for (const l of PATH_LOCALES) languages[l] = abs(localePath(path, l));
  languages['x-default'] = en;
  return { canonical: pathLocale ? abs(localePath(path, pathLocale)) : en, languages };
}

/** Open Graph locale for the language shown. */
export async function ogLocale(): Promise<string> {
  const l = await getLocale();
  return l === 'ar' ? 'ar_AE' : 'en_AE';
}

/** publicMetadata, with the language version's canonical, hreflang and Open Graph locale. */
export async function localizedMetadata(path: string, title: string, description: string, image?: string, translated = true): Promise<Metadata> {
  const m = publicMetadata(path, title, description, image);
  const alternates = await localeAlternates(path, translated);
  return { ...m, alternates, openGraph: { ...m.openGraph, url: alternates.canonical as string, locale: await ogLocale() } };
}
