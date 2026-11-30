/* Product images are seller uploads; retain their original aspect ratio. */
/* eslint-disable @next/next/no-img-element */
import type { Metadata } from 'next';
import Link from 'next/link';
import { ShoppingBag, Search, ArrowUpRight, Anchor, Package, Store, RefreshCw, Flame } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { getListingPromotions } from '@/lib/promotions';
import { PROMOTION_LABELS } from '@/lib/commerce';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata('/shop', 'Fishing Tackle & Pre-owned Gear in the UAE', 'Explore fishing tackle from UAE dealers and pre-owned equipment from local anglers. Compare real product photographs, prices and sellers.');
export const revalidate = 0;
const categories = ['All', 'Rod', 'Reel', 'Lure', 'Accessories', 'Boat', 'Other'];
type Listing = { id: string; title: string; price: number | null; photos: string[] | null; condition: string; category: string; emirate: string | null; seller_type: string | null; is_boosted: boolean | null; profiles: { display_name: string | null; shop_name: string | null; verified_retailer: boolean | null; account_type: string | null } | null };
export default async function ShopPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; market?: string; sort?: string }> }) {
  const params = await searchParams;
  const market = params.market === 'used' ? 'used' : params.market === 'dealers' ? 'dealers' : 'all';
  const category = categories.includes(params.category ?? '') ? params.category! : 'All';
  const search = (params.q ?? '').trim().slice(0,100);
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  let query = db.from('listings').select('id,title,price,photos,condition,category,emirate,seller_type,is_boosted,profiles(display_name,shop_name,verified_retailer,account_type)').eq('is_active', true).eq('is_sold', false);
  if (category !== 'All') query = query.eq('category', category);
  if (search) query = query.ilike('title', `%${search.replace(/[%_\\]/g, '')}%`);
  query = params.sort === 'price_low'
    ? query.order('price', { ascending: true, nullsFirst: false })
    : params.sort === 'price_high'
      ? query.order('price', { ascending: false, nullsFirst: false })
      : query.order('is_boosted', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
  const { data, error } = await query.limit(120);
  const listings = ((data ?? []) as unknown as Listing[]).filter(l => {
    const dealer = l.profiles?.verified_retailer === true;
    return market === 'all' || (market === 'dealers' ? dealer : !dealer && l.condition !== 'new');
  });
  const promos = await getListingPromotions(listings);
  function href(values: Record<string,string>) { const p = new URLSearchParams({ market, category, q: search, sort: params.sort ?? 'latest', ...values }); return `/shop?${p}`; }
  return <main className="min-h-screen bg-[#f5f8f7] pb-16 pt-24 text-slate-900">
    <section className="coastal-wrap pb-10 pt-6 sm:pt-10">
      <div className="flex flex-wrap items-center justify-between gap-5"><div><p className="coastal-eyebrow">The UAEAngler marketplace</p><h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">Good gear. Great days.</h1><p className="mt-4 max-w-xl text-slate-600">Find your next setup, discover local tackle shops, or give well-loved equipment a new adventure.</p></div><Link href="/shop/create" className="coastal-button">Sell your equipment <ArrowUpRight size={16} /></Link></div>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">{[{value:'all',label:'All fishing gear',text:'Explore the marketplace',Icon:ShoppingBag},{value:'dealers',label:'Tackle shops & dealers',text:'Browse verified retailer listings',Icon:Store},{value:'used',label:'Pre-owned by anglers',text:'Second-hand equipment, new adventures',Icon:RefreshCw}].map(({value,label,text,Icon}) => <Link key={value} href={href({market:value})} aria-current={market === value ? 'page' : undefined} className={`flex items-center gap-4 rounded-xl border p-5 transition-colors ${market===value?'border-teal-800 bg-teal-900 text-white':'border-slate-200 bg-white hover:border-teal-700'}`}><Icon size={24} className="shrink-0" /><span><strong className="block text-sm">{label}</strong><span className={`mt-1 block text-xs ${market===value?'text-teal-100':'text-slate-500'}`}>{text}</span></span></Link>)}</div>
    </section>
    <section className="coastal-wrap">
      <form className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4" action="/shop"><input type="hidden" name="market" value={market}/><input type="hidden" name="category" value={category}/><label className="flex min-w-[180px] flex-1 items-center gap-3"><Search size={19} className="text-teal-800"/><span className="sr-only">Search fishing gear</span><input name="q" defaultValue={search} placeholder="Search rods, reels, lures…" className="w-full bg-transparent py-2 outline-none"/></label><label><span className="sr-only">Sort products</span><select name="sort" defaultValue={params.sort ?? 'latest'} className="rounded-lg border border-slate-200 bg-white p-2 text-sm"><option value="latest">Latest arrivals</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option></select></label><button className="coastal-button !py-2.5 !text-sm">Find gear</button></form>
      <nav aria-label="Product categories" className="my-6 flex flex-wrap gap-2">{categories.map(c=><Link key={c} href={href({category:c})} aria-current={category===c?'page':undefined} className={`rounded-full border px-4 py-2 text-sm ${category===c?'border-teal-800 bg-teal-50 text-teal-900':'border-slate-200 bg-white text-slate-600 hover:border-teal-700'}`}>{c==='Rod'?'Rods':c==='Reel'?'Reels':c==='Lure'?'Lures':c}</Link>)}</nav>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">{market==='used'?'Pre-owned finds':market==='dealers'?'From local retailers':'Explore fishing gear'}</h2><span className="text-sm text-slate-500">{listings.length} items</span></div>
      {error ? <p role="alert" className="rounded-xl bg-white p-8 text-slate-600">We couldn’t load the marketplace. Please try again shortly.</p> : listings.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">{listings.map(l=>{const promo=promos[l.id];return <Link key={l.id} href={`/shop/${l.id}`} className="group overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-lg"><div className="relative flex aspect-square items-center justify-center bg-white p-5">{l.photos?.[0]? <img src={l.photos[0]} alt={l.title} loading="lazy" className="h-full w-full object-contain"/>:<Package size={48} className="text-slate-200"/>}<div className="absolute left-3 top-3 flex flex-col items-start gap-1"><span className="rounded-full bg-[#f3f7f5] px-2 py-1 text-[10px] font-medium text-teal-900">{l.condition==='new'?'New':l.condition==='like_new'?'Like new':'Pre-owned'}</span>{promo && <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700"><Flame size={10} />{PROMOTION_LABELS[promo.tag]}</span>}</div>{l.is_boosted?<span className="absolute right-3 top-3 rounded-full border border-[#d4af5a]/60 bg-[#faf3e3] px-2 py-1 text-[10px] font-semibold text-[#8a651c]">★ Featured</span>:''}</div><div className="border-t border-slate-100 p-4"><p className="truncate text-xs text-slate-500">{l.profiles?.shop_name || l.profiles?.display_name || 'UAEAngler seller'}</p><h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-medium group-hover:text-teal-800">{l.title}</h3><p className="mt-3 text-lg font-semibold text-slate-900">{promo?.previousPrice!=null && <s className="mr-2 align-middle text-xs font-normal text-slate-600"><span className="sr-only">Was </span>AED {promo.previousPrice.toLocaleString('en-AE')}</s>}{l.price!=null?`AED ${Number(l.price).toLocaleString('en-AE')}`:'Ask for price'}</p><p className="mt-2 text-xs text-slate-500">{l.emirate || 'United Arab Emirates'}{l.profiles?.verified_retailer?' · Verified retailer':''}</p></div></Link>;})}</div>:<div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center"><ShoppingBag size={38} className="mx-auto text-teal-800"/><h3 className="mt-4 font-serif text-2xl">Make room for your next adventure.</h3><p className="mx-auto mt-3 max-w-md text-sm text-slate-500">{search?'No items match this search. Try another term or category.':'This collection is waiting for its first listings. List your equipment or introduce your tackle shop.'}</p><Link href={search?'/shop':'/shop/create'} className="mt-5 inline-block font-medium text-teal-800 underline underline-offset-4">{search?'Browse all gear':'Create a listing'}</Link></div>}
      <div className="mt-12 grid gap-4 sm:grid-cols-2"><Link href="/charters" className="flex items-center justify-between gap-4 rounded-2xl bg-[#163b48] p-7 text-white"><div><Anchor size={24}/><h2 className="mt-4 font-serif text-2xl">Take it offshore.</h2><p className="mt-2 text-sm text-slate-200">Explore fishing charters across the Emirates.</p></div><ArrowUpRight size={24}/></Link><Link href="/advertise" className="flex items-center justify-between gap-4 rounded-2xl border border-teal-900/15 bg-[#eaf3ee] p-7"><div><Store size={24} className="text-teal-800"/><h2 className="mt-4 font-serif text-2xl">Your shop. Their next catch.</h2><p className="mt-2 text-sm text-slate-600">Reach anglers with dedicated advertising placements.</p></div><ArrowUpRight size={24}/></Link></div>
    </section>
  </main>;
}
