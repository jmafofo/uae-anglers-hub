type T = (key: string, vars?: Record<string, string | number>) => string;

/** The forum categories seeded in supabase/schema.sql, by slug: [name, description] in English. */
const CATEGORIES: Record<string, [string, string]> = {
  'spots-tips': ['Fishing Spots & Tips', 'Share your favourite spots and local knowledge'],
  'catch-reports': ['Catch Reports', 'Log your sessions and show off your catches'],
  'gear-tackle': ['Gear & Tackle', 'Rods, reels, lures — what works in UAE waters'],
  'tournaments-events': ['Tournaments & Events', 'Upcoming competitions and event announcements'],
  'regulations-rules': ['Regulations & Rules', 'UAE fishing laws, licensing, protected species'],
  general: ['General Discussion', 'Anything fishing-related goes here'],
};
const key = (slug: string) => slug.replace(/-/g, '_');

/** A category's name in the reader's language. A renamed or new category keeps its own name. */
export function categoryName(t: T, cat: { slug?: string | null; name: string }): string {
  const known = cat.slug ? CATEGORIES[cat.slug] : undefined;
  return known && known[0] === cat.name ? t(`forum.cat_${key(cat.slug!)}`) : cat.name;
}

/** A category's description in the reader's language, as above. */
export function categoryDescription(t: T, cat: { slug?: string | null; description?: string | null }): string {
  const known = cat.slug ? CATEGORIES[cat.slug] : undefined;
  return known && known[1] === cat.description ? t(`forum.cat_${key(cat.slug!)}_desc`) : cat.description ?? '';
}

/** English text for the category keys (copied into the phrase files). */
export const categoryPhrases = Object.fromEntries(Object.entries(CATEGORIES).flatMap(([slug, [name, desc]]) => [[`forum.cat_${key(slug)}`, name], [`forum.cat_${key(slug)}_desc`, desc]]));

/** parseTags' error, in the reader's language (null when the tags are fine). */
export function tagErrorText(t: T, input: string, max: number, maxLength: number, re: RegExp): string | null {
  const raw = input.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (raw.length > max) return t('forum.tags_too_many', { n: max });
  for (const tag of raw) {
    if (tag.length > maxLength) return t('forum.tag_too_long', { tag, n: maxLength });
    if (!re.test(tag)) return t('forum.tag_invalid', { tag });
  }
  return null;
}

/** friendlyForumError in the reader's language. The daily-limit messages come from the database and stay as they are. */
export function forumErrorText(t: T, err: { message?: string } | null | undefined): string | null {
  if (!err?.message) return null;
  if (err.message.includes('Daily thread limit reached') || err.message.includes('Daily reply limit reached')) return err.message;
  if (err.message.includes('forum_threads_tags_check')) return t('forum.tags_check');
  return null;
}
