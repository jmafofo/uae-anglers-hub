type T = (key: string, vars?: Record<string, string | number>) => string;
/** An emirate's name in the reader's language ("Dubai" → "دبي"); other places are shown as stored. */
export function placeName(t: T, name: string): string {
  const key = `place.${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const s = t(key);
  return s === key ? name : s;
}
