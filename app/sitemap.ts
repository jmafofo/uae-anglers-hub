import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { emirates } from '@/lib/spots';
import { allGuideSpots } from '@/lib/community-spots';
import { fishSpecies } from '@/lib/species';
import { SITE_URL } from '@/lib/seo';
import { PATH_LOCALES, hasLocalePath, localePath } from '@/lib/i18n/paths';

export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = ['', '/about', '/contact', '/spots', '/species', '/weather', '/regulations', '/fishing-licence',
    '/beginners-guide', '/charters', '/shop', '/dealers/join', '/videos', '/videos/submit', '/catch-of-the-month', '/community', '/advertise', '/assistant',
    '/conservation', '/research', '/research/biogenome', '/ocean-sentinel', '/downloads',
    '/privacy-policy', '/terms-of-service', '/editorial-policy', '/species/photo-credits'];
  // A page translated in full is listed once per language address, each naming the others (hreflang).
  const withLanguages = (path: string, translated = true): MetadataRoute.Sitemap => {
    if (!translated || !hasLocalePath(path || '/')) return [{ url: SITE_URL + path }];
    const languages: Record<string, string> = { en: SITE_URL + path };
    for (const l of PATH_LOCALES) languages[l] = SITE_URL + localePath(path || '/', l);
    return Object.values(languages).map(url => ({ url, alternates: { languages: { ...languages, 'x-default': SITE_URL + path } } }));
  };
  const entries: MetadataRoute.Sitemap = [
    ...paths.flatMap(path => withLanguages(path)),
    ...emirates.flatMap(name => withLanguages('/fishing/' + name.toLowerCase().replaceAll(' ', '-'))),
    ...(await allGuideSpots()).flatMap(spot => withLanguages('/spots/' + spot.slug, !spot.community || !!spot.translations?.ar)),
    ...fishSpecies.flatMap(species => withLanguages('/species/' + species.slug)),
  ];
  // Omit lastModified unless a genuine content-update date is available.
  // Anonymous reads obey the same RLS as public detail pages.
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  for (const table of ['charters', 'listings'] as const) {
    for (let offset = 0; ; offset += 1000) {
      let query = db.from(table).select(table === 'charters' ? 'slug' : 'id').order(table === 'charters' ? 'slug' : 'id');
      if (table === 'listings') query = query.eq('is_active', true).eq('is_sold', false);
      const { data, error } = await query.range(offset, offset + 999);
      if (error) throw new Error('Sitemap public ' + table + ' query failed: ' + error.code);
      for (const row of data ?? []) {
        const record = row as unknown as { id?: string; slug?: string };
        const key = table === 'charters' ? record.slug : record.id;
        if (key) entries.push({ url: SITE_URL + '/' + (table === 'charters' ? 'charters' : 'shop') + '/' + encodeURIComponent(key) });
      }
      if (entries.length >= 49000) throw new Error('Split sitemap before reaching 50,000 URLs');
      if (!data || data.length < 1000) break;
    }
  }
  return entries;
}
