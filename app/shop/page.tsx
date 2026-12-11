import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { ShoppingBag, Search, ArrowUpRight, Anchor, Store, SlidersHorizontal } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import ListingCard, { type ShopListing } from '@/components/commerce/ListingCard';
import ShopFilters from '@/components/commerce/ShopFilters';
import { getDeliveryDays, getListingPromotions } from '@/lib/promotions';
import { SHOP_CATEGORIES, activeFilterCount, brandOptions, brandSpellings, parseShopFilters, searchTerm, shopHref, shopParams, shopRows, type ShopParams } from '@/lib/shop';
import { publicMetadata } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import { categoryLabel } from '@/lib/i18n/shop';

export const metadata: Metadata = publicMetadata('/shop', 'Fishing Tackle & Pre-owned Gear in the UAE', 'Explore fishing tackle from UAE dealers and pre-owned equipment from local anglers. Compare real product photographs, prices and sellers.');
export const revalidate = 0;
const MARKETS = [{ value: 'all', label: 'shop.market_all' }, { value: 'dealers', label: 'shop.market_dealers' }, { value: 'used', label: 'shop.market_used' }] as const;

export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopParams> }) {
  const f = parseShopFilters(await searchParams);
  const { t, dir } = await getT();
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  let brandQuery = db.from('listings').select('brand').eq('is_active', true).eq('is_sold', false).not('brand', 'is', null);
  if (f.category !== 'All') brandQuery = brandQuery.eq('category', f.category);
  const { data: brandRows } = await brandQuery.limit(1000);
  const brands = brandOptions((brandRows ?? []).map(r => r.brand as string | null));
  let query = db.from('listings').select('id,user_id,title,price,photos,condition,category,emirate,is_boosted,stock_quantity,created_at,profiles(display_name,shop_name,verified_retailer,subscription_tier)').eq('is_active', true).eq('is_sold', false);
  if (f.category !== 'All') query = query.eq('category', f.category);
  const term = searchTerm(f.q);
  if (term) query = query.or(`title.ilike."%${term}%",brand.ilike."%${term}%"`);
  if (f.brands.length) query = query.in('brand', brandSpellings(f.brands, brands));
  if (f.conditions.length) query = query.in('condition', f.conditions);
  if (f.emirate) query = query.eq('emirate', f.emirate);
  if (f.min !== null) query = query.gte('price', f.min);
  if (f.max !== null) query = query.lte('price', f.max);
  query = f.sort === 'latest'
    ? query.order('is_boosted', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false })
    : query.order('price', { ascending: f.sort === 'price_low', nullsFirst: false });
  const { data, error } = await query.limit(120);
  const listings = ((data ?? []) as unknown as ShopListing[]).filter(l => {
    const dealer = l.profiles?.subscription_tier === 'business' || l.profiles?.verified_retailer === true;
    return f.market === 'all' || (f.market === 'dealers' ? dealer : !dealer && l.condition !== 'new');
  });
  const [promos, delivery] = await Promise.all([getListingPromotions(listings), getDeliveryDays(listings)]);
  const card = (l: ShopListing) => <ListingCard listing={l} promo={promos[l.id]} deliveryDays={delivery[l.user_id]} />;

  const filterCount = activeFilterCount(f);
  const browsing = shopParams(f).length === 0;
  const rows = browsing ? shopRows(listings, new Set(Object.keys(promos).filter(id => promos[id].tag === 'hot_deal'))) : [];
  const heading = f.q ? t('shop.results_for', { q: f.q }) : f.market === 'used' ? t('shop.heading_used') : f.market === 'dealers' ? t('shop.heading_dealers') : t('shop.heading_all');

  return <main dir={dir} className="min-h-screen bg-[#f5f8f7] pb-24 pt-20 text-slate-900 sm:pt-24">
    <div className="coastal-wrap">
      <div className="flex items-center justify-between gap-4 py-3 sm:py-5">
        <div>
          <p className="coastal-eyebrow hidden sm:block">{t('shop.eyebrow')}</p>
          <h1 className="font-serif text-2xl tracking-tight sm:mt-2 sm:text-4xl">{t('shop.title')}</h1>
        </div>
        <Link href="/shop/create" className="coastal-button shrink-0 !min-h-11 !px-4 !py-2 sm:!px-6"><span>{t('shop.sell')}<span className="hidden sm:inline">{t('shop.sell_more')}</span></span> <ArrowUpRight size={16} className="rtl:-scale-x-100" /></Link>
      </div>

      <Form key={shopHref(f)} action="/shop" role="search" className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white p-1.5 ps-4">
        {shopParams({ ...f, q: '' }).map(([k, v]) => <input key={k + v} type="hidden" name={k} value={v} />)}
        <label className="min-w-0 flex-1"><span className="sr-only">{t('shop.search_label')}</span><input name="q" type="search" defaultValue={f.q} placeholder={t('shop.search_placeholder')} className="w-full bg-transparent py-2 text-base text-slate-900 placeholder-slate-500 outline-none" /></label>
        <button className="coastal-button shrink-0 !min-h-11 !px-4 !py-2" type="submit"><Search size={18} /><span className="sr-only sm:not-sr-only">{t('shop.find_gear')}</span></button>
      </Form>

      <nav aria-label={t('shop.categories_aria')} className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ value: 'All', label: 'All' }, ...SHOP_CATEGORIES].map(c => <Link key={c.value} href={shopHref(f, { category: c.value })} aria-current={f.category === c.value ? 'page' : undefined} className={`shrink-0 rounded-full border px-4 py-2 text-sm ${f.category === c.value ? 'border-teal-800 bg-teal-50 font-medium text-teal-900' : 'border-slate-300 bg-white text-slate-700 hover:border-teal-700'}`}>{categoryLabel(t, c.value, c.label)}</Link>)}
      </nav>
      <nav aria-label={t('shop.seller_type_aria')} className="mt-2 flex rounded-xl border border-slate-300 bg-white p-1 sm:inline-flex">
        {MARKETS.map(m => <Link key={m.value} href={shopHref(f, { market: m.value })} aria-current={f.market === m.value ? 'page' : undefined} className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-center text-sm font-medium sm:px-5 ${f.market === m.value ? 'bg-teal-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>{t(m.label)}</Link>)}
      </nav>

      <div className="mt-3 grid gap-6 sm:mt-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <aside aria-label={t('shop.filters')} className="hidden lg:block"><div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-5"><ShopFilters filters={f} brands={brands} /></div></aside>
        <div className="min-w-0">
          <details className="mb-5 rounded-xl border border-slate-300 bg-white lg:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden"><SlidersHorizontal size={16} />{t('shop.filters')}{filterCount > 0 && ` (${filterCount})`}</summary>
            <div className="border-t border-slate-200 p-4"><ShopFilters filters={f} brands={brands} /></div>
          </details>
      {rows.map(row => <section key={row.title} className="mb-7 min-w-0" aria-labelledby={`row-${row.title}`}>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id={`row-${row.title}`} className="font-serif text-xl tracking-tight sm:text-2xl">{row.category ? categoryLabel(t, row.category, row.title) : t(row.title === 'Deals' ? 'shop.row_deals' : 'shop.row_new')}</h2>
          {row.category && <Link href={shopHref(f, { category: row.category })} className="text-sm font-medium text-teal-800 underline underline-offset-4">{t('shop.see_all')}</Link>}
        </div>
        <ul className="relative -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:scroll-px-0 sm:gap-4 sm:px-0">
          {row.items.map(l => <li key={l.id} className="w-[44%] shrink-0 snap-start sm:w-52">{card(l)}</li>)}
        </ul>
      </section>)}

        <section aria-labelledby="shop-results">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="shop-results" className="font-serif text-xl tracking-tight sm:text-2xl">{heading} <span className="whitespace-nowrap font-sans text-sm tracking-normal text-slate-600">{t(listings.length === 1 ? 'shop.item_count_one' : 'shop.item_count', { n: listings.length })}</span></h2>
            <nav aria-label={t('shop.sort_aria')} className="flex gap-3 text-sm">{([['latest', t('shop.sort_latest')], ['price_low', t('shop.sort_price_low')], ['price_high', t('shop.sort_price_high')]] as const).map(([v, label]) => <Link key={v} href={shopHref(f, { sort: v })} aria-current={f.sort === v ? 'true' : undefined} className={f.sort === v ? 'py-1 font-semibold text-teal-900 underline underline-offset-4' : 'py-1 text-slate-600 hover:text-teal-800'}>{label}</Link>)}</nav>
          </div>
          {error ? <p role="alert" className="rounded-xl bg-white p-8 text-slate-600">{t('shop.load_error')}</p>
            : listings.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">{listings.map(l => <li key={l.id}>{card(l)}</li>)}</ul>
            : <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center"><ShoppingBag size={38} className="mx-auto text-teal-800" /><h3 className="mt-4 font-serif text-2xl">{browsing ? t('shop.empty_open_title') : t('shop.empty_none_title')}</h3><p className="mx-auto mt-3 max-w-md text-sm text-slate-600">{browsing ? t('shop.empty_open_text') : t('shop.empty_none_text')}</p><Link href={browsing ? '/shop/create' : '/shop'} className="mt-5 inline-block font-medium text-teal-800 underline underline-offset-4">{browsing ? t('shop.list_your_gear') : t('shop.browse_all')}</Link></div>}
        </section>
        </div>
      </div>

      <div className="mt-12 grid gap-4 sm:grid-cols-2"><Link href="/charters" className="flex items-center justify-between gap-4 rounded-2xl bg-[#163b48] p-7 text-white"><div><Anchor size={24}/><h2 className="mt-4 font-serif text-2xl">{t('shop.offshore_title')}</h2><p className="mt-2 text-sm text-slate-200">{t('shop.offshore_text')}</p></div><ArrowUpRight size={24} className="rtl:-scale-x-100"/></Link><Link href="/dealers/join" className="flex items-center justify-between gap-4 rounded-2xl border border-teal-900/15 bg-[#eaf3ee] p-7"><div><Store size={24} className="text-teal-800"/><h2 className="mt-4 font-serif text-2xl">{t('shop.dealer_title')}</h2><p className="mt-2 text-sm text-slate-600">{t('shop.dealer_text')}</p></div><ArrowUpRight size={24} className="rtl:-scale-x-100"/></Link></div>
    </div>
  </main>;
}
