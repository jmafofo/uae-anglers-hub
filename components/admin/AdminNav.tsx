'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PAGES = [['/admin', 'Overview'], ['/admin/issues', 'Issues'], ['/admin/charters', 'Charters'], ['/admin/dealers', 'Dealers'], ['/admin/moderation', 'Moderation'], ['/admin/videos', 'Videos'], ['/admin/contributions', 'Spots'], ['/admin/species', 'Species'], ['/admin/banner-bids', 'Ad bids'], ['/admin/ads', 'Ads'], ['/admin/news', 'News'], ['/admin/health', 'API keys']];
export default function AdminNav() {
  const path = usePathname();
  return <nav aria-label="Admin" className="sticky top-14 z-30 border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">{PAGES.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium ${path === href ? 'border-[#23675e] text-[#23675e]' : 'border-transparent text-slate-700 hover:text-[#15313f]'}`}>{label}</Link>)}</div></nav>;
}
