/**
 * Joins the spot guide's species names ("Kingfish", "Hammour", "Grouper") to species pages,
 * so spot and species pages can link to each other, and finds the right page for a
 * common name or misspelling typed into a species address (/species/hamour).
 */
import { fishSpecies, slugify } from './species';
import { fishingSpots, type FishingSpot } from './spots';

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Every English name a species goes by: its name, the part before or inside brackets, its aliases.
const byName = new Map<string, Set<string>>();
for (const s of fishSpecies) {
  const names = [s.name, s.name.replace(/\s*\(.*\)/, ''), s.name.match(/\(([^)]+)\)/)?.[1], ...(s.aliases ?? []), s.slug.replace(/-/g, ' ')];
  for (const n of names) {
    const k = n && norm(n);
    if (!k) continue;
    byName.set(k, (byName.get(k) ?? new Set()).add(s.slug));
  }
}

// Spelling variants anglers use that the data does not list.
const EXTRA: Record<string, string> = { hamour: 'hammour', hamoor: 'hammour', hammor: 'hammour', sherri: 'spangled-emperor', 'queen fish': 'queenfish' };

/** The one species page a name means, or undefined if it names a group ("Grouper") or several species. */
export function speciesSlugForName(name: string): string | undefined {
  const k = norm(name);
  if (EXTRA[k]) return EXTRA[k];
  const hit = byName.get(k) ?? byName.get(k.replace(/s$/, ''));
  return hit && hit.size === 1 ? [...hit][0] : undefined;
}

// Freshwater fish named at inland spots: the guide's species pages are all sea fish.
const FRESHWATER = new Set(['carp', 'tilapia', 'catfish', 'striped bass', 'sea bass']);
const VAGUE = new Set(['fish', 'species', 'variety', 'various', 'small', 'medium', 'reef', 'coastal', 'deep', 'sea', 'good', 'poison']);

/** For a group name ("Barracuda", "Groupers", "Puffer fish"): a species search that finds something, else undefined. */
export function speciesSearchFor(name: string): string | undefined {
  const n = norm(name);
  if (FRESHWATER.has(n) || FRESHWATER.has(n.replace(/s$/, ''))) return undefined;
  // The group word: the last word that is not "fish", "species" and the like ("Small Barracuda" → barracuda).
  const word = n.split(' ').filter(w => !VAGUE.has(w)).pop()?.replace(/s$/, '');
  if (!word || word.length < 3) return undefined;
  const re = new RegExp(`\\b${word}s?\\b`);
  const found = fishSpecies.some(s => re.test(norm([s.name, ...(s.aliases ?? [])].join(' '))));
  return found ? `/species?q=${encodeURIComponent(word)}` : undefined;
}

/** Where a spot's species name should link: its page, a search, or nowhere ("Various species"). */
export function speciesHref(name: string): string | undefined {
  const slug = speciesSlugForName(name);
  return slug ? `/species/${slug}` : speciesSearchFor(name);
}

/** The guide's spots where anglers report this species, matched by exact name only. */
export function spotsForSpecies(slug: string): FishingSpot[] {
  return fishingSpots.filter(spot => spot.species.some(n => speciesSlugForName(n) === slug));
}

const SLUGS = new Set(fishSpecies.map(s => s.slug));
const ALIAS_SLUGS = new Map<string, string>();
for (const [k, set] of byName) {
  const to = set.size === 1 ? [...set][0] : undefined;
  const from = slugify(k);
  if (to && from && !SLUGS.has(from) && !ALIAS_SLUGS.has(from)) ALIAS_SLUGS.set(from, to);
}
for (const [k, to] of Object.entries(EXTRA)) { const from = slugify(k); if (!SLUGS.has(from)) ALIAS_SLUGS.set(from, to); }

/** The species page a common name or misspelling in the address means (/species/kingfish → spanish-mackerel). */
export function speciesSlugForAlias(slug: string): string | undefined {
  return ALIAS_SLUGS.get(slug.toLowerCase());
}
