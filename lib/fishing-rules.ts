export type FishingRule = { id: string; title: string; description: string | null; authority: string | null; emirate: string | null; legal_ref: string | null; source_url: string | null; effective_until: string | null; min_size_cm?: number | null; species_names?: string[] | null; species_slugs?: string[] | null };
/** Country-wide rules first, then each emirate; rules whose end date has passed are left out. */
export function groupRules(rules: FishingRule[], today: string) {
  const groups = new Map<string, FishingRule[]>();
  for (const r of [...rules].sort((a, b) => (a.emirate ?? '').localeCompare(b.emirate ?? ''))) {
    if (r.effective_until && r.effective_until < today) continue;
    const place = r.emirate ?? 'Everywhere in the UAE';
    groups.set(place, [...(groups.get(place) ?? []), r]);
  }
  return [...groups];
}
