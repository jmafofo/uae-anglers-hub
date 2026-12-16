// Licence summaries shown on the home, emirate and spot pages.
// They repeat rules on /regulations (fishing_regulations, verified on RULES_CHECKED); update both together.
export const RULES_CHECKED = '2026-12-01';

const BY_EMIRATE: Record<string, string> = {
  'Abu Dhabi': 'licence.ad_text',
  Dubai: 'licence.dxb_text',
  'Ras Al Khaimah': 'licence.rak_text',
};

/** Phrase key for the licence rule where this emirate's spots are. */
export function licenceKey(emirate: string): string {
  return BY_EMIRATE[emirate] ?? 'licence.other_text';
}
