import type { Locale } from './config';

/** Translated text for one fish or one spot. Anything missing falls back to the English in lib/species or lib/spots. */
export type SpeciesText = { habitat?: string; description?: string; funFacts?: string[] };
export type SpotText = { name?: string; access?: string; bestTime?: string; description?: string; facilities?: string[] };

export type MarinaText = { alt?: string; caption?: string; styles?: string };
type Extra = { tips?: Record<string, string>; marinas?: Record<string, MarinaText> };
type Content = { species: Record<string, SpeciesText>; spots: Record<string, SpotText>; extra: Extra };
const cache = new Map<Locale, Content>();

async function load(locale: Locale): Promise<Content> {
  if (locale === 'en') return { species: {}, spots: {}, extra: {} };
  const hit = cache.get(locale);
  if (hit) return hit;
  const [species, spots, extra] = await Promise.all([
    import(`@/locales/content/${locale}/species.json`).then(m => m.default as Content['species']).catch(() => ({})),
    import(`@/locales/content/${locale}/spots.json`).then(m => m.default as Content['spots']).catch(() => ({})),
    import(`@/locales/content/${locale}/extra.json`).then(m => m.default as Extra).catch(() => ({} as Extra)),
  ]);
  const c = { species, spots, extra };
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
export async function localizeSpot<T extends { slug: string; name?: string; access?: string; bestTime?: string; description?: string; facilities?: string[]; translations?: Partial<Record<string, { description?: string; access?: string; bestTime?: string }>> }>(p: T, locale: Locale): Promise<T> {
  // Spots anglers added carry their own translations.
  const own = p.translations?.[locale];
  if (own) return { ...p, access: own.access || p.access, bestTime: own.bestTime || p.bestTime, description: own.description || p.description };
  const tr = (await load(locale)).spots[p.slug];
  if (!tr) return p;
  return { ...p, name: tr.name || p.name, access: tr.access || p.access, bestTime: tr.bestTime || p.bestTime, description: tr.description || p.description, facilities: tr.facilities?.length === p.facilities?.length ? tr.facilities : p.facilities };
}

/** The fishing-tips paragraph of a spot in the reader's language (English if not translated). */
export async function localizeSpotTips(slug: string, english: string, locale: Locale): Promise<string> {
  return (await load(locale)).extra.tips?.[slug] || english;
}

/** A marina's caption, photo text and fishing styles in the reader's language. */
export async function localizeMarina<T extends { slug: string; alt: string; caption: string; styles: string; name: string }>(m: T, locale: Locale): Promise<T> {
  const tr = (await load(locale)).extra.marinas?.[m.slug];
  if (!tr) return m;
  // The caption equals the name when the photo is the marina itself; keep that test working.
  return { ...m, alt: tr.alt || m.alt, caption: m.caption === m.name ? m.caption : tr.caption || m.caption, styles: tr.styles || m.styles };
}
