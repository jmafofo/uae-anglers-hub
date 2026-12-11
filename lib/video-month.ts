export type RankedVideo = { id: string; videoId: string; title: string; creator: string; likes: number };

/** First day of the month in the UAE (UTC+4, no daylight saving); offset -1 is last month. */
export function monthKey(now = new Date(), offset = 0): string {
  const local = new Date(now.getTime() + 4 * 3600000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + offset, 1)).toISOString().slice(0, 10);
}
export const monthName = (key: string, locale = 'en-GB') => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`));
/** A month with no votes has no winner. */
export const winner = (ranking: RankedVideo[]) => (ranking[0]?.likes > 0 ? ranking[0] : null);
