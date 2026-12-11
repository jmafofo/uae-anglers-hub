/**
 * Fixed values stored in English in the species and charter data (edibility,
 * danger level, habitat, conservation status, coast). Shown in the reader's
 * language through phrase keys; an unknown value is shown as stored.
 */
type T = (key: string, vars?: Record<string, string | number>) => string;
export type VocabGroup = 'edibility' | 'danger' | 'habitat' | 'status' | 'coast';

const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function vocab(t: T, group: VocabGroup, value: string | null | undefined): string {
  if (!value) return '';
  const raw = group === 'coast' && value === 'Persian Gulf' ? 'arabian_gulf' : slug(value);
  const key = `vocab.${group}_${raw}`;
  const s = t(key);
  return s === key ? (group === 'coast' && value === 'Persian Gulf' ? 'Arabian Gulf' : value) : s;
}
