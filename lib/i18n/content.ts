import type { Locale } from './config';

/** Translated text for one fish or one spot. Anything missing falls back to the English in lib/species or lib/spots. */
export type SpeciesText = { habitat?: string; description?: string; funFacts?: string[] };
export type SpotText = { access?: string; bestTime?: string; description?: string; facilities?: string[] };

type Content = { species: Record<string, SpeciesText>; spots: Record<string, SpotText> };
const cache = new Map<Locale, Content>();

async function load(locale: Locale): Promise<Content> {
  if (locale === 'en') return { species: {}, spots: {} };
  const hit = cache.get(locale);
  if (hit) return hit;
  const [species, spots] = await Promise.all([
    import(`@/locales/content/${locale}/species.json`).then(m => m.default as Content['species']).catch(() => ({})),
    import(`@/locales/content/${locale}/spots.json`).then(m => m.default as Content['spots']).catch(() => ({})),
  ]);
  const c = { species, spots };
  cache.set(locale, c);
  return c;
}

/** The fish with its descriptive text in the reader's language. */
export async function localizeSpecies<T extends { slug: string; habitat?: string; description?: string; funFacts?: string[] }>(s: T, locale: Locale): Promise<T> {
  const tr = (await load(locale)).species[s.slug];
  if (!tr) return s;
  return { ...s, habitat: tr.habitat || s.habitat, description: tr.description || s.description, funFacts: tr.funFacts?.length === s.funFacts?.length ? tr.funFacts : s.funFacts };
}

/** The spot with its descriptive text in the reader's language. */
export async function localizeSpot<T extends { slug: string; access?: string; bestTime?: string; description?: string; facilities?: string[] }>(p: T, locale: Locale): Promise<T> {
  const tr = (await load(locale)).spots[p.slug];
  if (!tr) return p;
  return { ...p, access: tr.access || p.access, bestTime: tr.bestTime || p.bestTime, description: tr.description || p.description, facilities: tr.facilities?.length === p.facilities?.length ? tr.facilities : p.facilities };
}
