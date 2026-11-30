import { emirates } from '@/lib/spots';

export const SHOP_CATEGORIES = [
  { value: 'Rod', label: 'Rods' }, { value: 'Reel', label: 'Reels' }, { value: 'Lure', label: 'Lures' },
  { value: 'Accessories', label: 'Accessories' }, { value: 'Boat', label: 'Boats' }, { value: 'Other', label: 'Other' },
] as const;
export const SHOP_CONDITIONS = [
  { value: 'new', label: 'New' }, { value: 'like_new', label: 'Like new' }, { value: 'good', label: 'Good' }, { value: 'fair', label: 'Fair' },
] as const;
const SORTS = ['latest', 'price_low', 'price_high'] as const;

export type ShopFilters = {
  q: string; category: string; market: 'all' | 'dealers' | 'used'; sort: typeof SORTS[number];
  conditions: string[]; brands: string[]; emirate: string; min: number | null; max: number | null;
};
export type ShopParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
/** Same rules as the listings_brand_format database constraint. */
export function cleanBrand(v: string) {
  return v.replace(/[",()\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
}
const brandKey = (v: string) => v.toLowerCase();
/** Text for a PostgREST ilike pattern: no wildcards or filter syntax. */
export const searchTerm = (q: string) => q.replace(/[%_*\\",()]/g, ' ').trim();

export type BrandOption = { key: string; label: string; count: number; spellings: string[] };
/** One option per brand, however sellers typed it; the most common spelling is the label. */
export function brandOptions(values: Array<string | null>): BrandOption[] {
  const groups = new Map<string, Map<string, number>>();
  for (const v of values) {
    if (!v) continue;
    const g = groups.get(brandKey(v)) ?? new Map<string, number>();
    g.set(v, (g.get(v) ?? 0) + 1);
    groups.set(brandKey(v), g);
  }
  return [...groups].map(([key, g]) => {
    const spellings = [...g].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return { key, label: spellings[0][0], count: spellings.reduce((n, x) => n + x[1], 0), spellings: spellings.map(x => x[0]) };
  }).sort((a, b) => a.label.localeCompare(b.label));
}
/** Every stored spelling for the chosen brands; unknown brands match nothing rather than being ignored. */
export function brandSpellings(selected: string[], options: BrandOption[]) {
  return selected.flatMap(b => options.find(o => o.key === b)?.spellings ?? [b]);
}

function price(v: string | string[] | undefined) {
  const s = first(v).trim();
  const n = Number(s);
  return s !== '' && Number.isFinite(n) && n >= 0 && n <= 99999999 ? n : null;
}

export function parseShopFilters(p: ShopParams): ShopFilters {
  const category = first(p.category), market = first(p.market), sort = first(p.sort), emirate = first(p.emirate);
  const wanted = Array.isArray(p.condition) ? p.condition : [first(p.condition)];
  const brands = (Array.isArray(p.brand) ? p.brand : [first(p.brand)]).slice(0, 20).map(b => brandKey(cleanBrand(b))).filter(Boolean);
  let min = price(p.min), max = price(p.max);
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  return {
    q: first(p.q).trim().slice(0, 100),
    category: SHOP_CATEGORIES.some(c => c.value === category) ? category : 'All',
    market: market === 'used' || market === 'dealers' ? market : 'all',
    sort: SORTS.find(s => s === sort) ?? 'latest',
    conditions: SHOP_CONDITIONS.map(c => c.value as string).filter(v => wanted.includes(v)),
    brands: [...new Set(brands)].sort(),
    emirate: emirates.includes(emirate) ? emirate : '',
    min, max,
  };
}

/** Only non-default values, so shared links stay short. */
export function shopParams(f: ShopFilters): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  if (f.q) out.push(['q', f.q]);
  if (f.category !== 'All') out.push(['category', f.category]);
  if (f.market !== 'all') out.push(['market', f.market]);
  if (f.sort !== 'latest') out.push(['sort', f.sort]);
  for (const c of f.conditions) out.push(['condition', c]);
  for (const b of f.brands) out.push(['brand', b]);
  if (f.emirate) out.push(['emirate', f.emirate]);
  if (f.min !== null) out.push(['min', String(f.min)]);
  if (f.max !== null) out.push(['max', String(f.max)]);
  return out;
}
export function shopHref(f: ShopFilters, change: Partial<ShopFilters> = {}) {
  const query = new URLSearchParams(shopParams({ ...f, ...change })).toString();
  return query ? `/shop?${query}` : '/shop';
}
/** Sidebar filters in use (search, category, market and sort have their own controls). */
export function activeFilterCount(f: ShopFilters) {
  return f.conditions.length + f.brands.length + (f.emirate ? 1 : 0) + (f.min !== null || f.max !== null ? 1 : 0);
}

/** Scarcity is only worth saying for new stock; a used item is always a single piece. */
export function stockLabel(condition: string, stock: number | null): string | null {
  if (stock === 0) return 'Out of stock';
  return condition === 'new' && stock !== null && stock <= 3 ? `Only ${stock} left` : null;
}

type RowListing = { id: string; category: string; created_at: string };
/** Front-page rows. Skipped until there is enough stock for them to differ from the full grid. */
export function shopRows<T extends RowListing>(listings: T[], dealIds: Set<string>) {
  if (listings.length < 12) return [];
  const newest = [...listings].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return [
    { title: 'Deals', items: listings.filter(l => dealIds.has(l.id)), category: null as string | null },
    { title: 'New arrivals', items: newest, category: null as string | null },
    ...SHOP_CATEGORIES.slice(0, 3).map(c => ({ title: c.label as string, items: listings.filter(l => l.category === c.value), category: c.value as string | null })),
  ].filter(r => r.items.length >= 3).map(r => ({ ...r, items: r.items.slice(0, 10) }));
}
