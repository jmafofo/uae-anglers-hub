import { intlLocale } from '@/lib/i18n/config';
import { categoryName } from '@/lib/i18n/forum';
import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageSquare, Plus, ArrowLeft, Clock, ThumbsUp, Filter, ChevronDown, ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const PAGE_SIZE = 20;

export const metadata: Metadata = {
  title: 'All Threads — UAE Fishing Forum',
  description:
    'Browse all discussion threads across every category on the UAEAngler forum.',
};

// Force fresh render — new threads must appear instantly on this
// listing rather than waiting up to 30s for revalidation.
export const dynamic = 'force-dynamic';

const SORT_OPTIONS = [
  { label: 'forum.sort_active', value: 'active', icon: TrendingUp },
  { label: 'forum.sort_newest', value: 'newest', icon: Clock },
  { label: 'forum.sort_top', value: 'top', icon: ThumbsUp },
];

export default async function AllThreadsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; category?: string; page?: string }>;
}) {
  const { sort = 'active', category, page: pageStr } = await searchParams;
  const page = Math.max(1, Number(pageStr) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // Fetch categories for filter
  const { data: categories } = await supabase
    .from('forum_categories')
    .select('id, name, slug, icon, thread_count')
    .order('created_at');

  // Build thread query
  let query = supabase
    .from('forum_threads')
    .select('*, profiles!forum_threads_user_id_fkey(display_name, username), forum_categories(name, slug, icon)')
    .eq('visibility', 'public'); // Only public threads on the all-threads wall

  if (category) {
    const cat = categories?.find((c) => c.slug === category);
    if (cat) query = query.eq('category_id', cat.id);
  }

  if (sort === 'newest') {
    query = query.order('created_at', { ascending: false });
  } else if (sort === 'top') {
    query = query.order('upvotes', { ascending: false });
  } else {
    // active = combination of recency and engagement
    query = query.order('updated_at', { ascending: false });
  }

  const { data: threadsRaw } = await query.range(offset, offset + PAGE_SIZE);
  const threads = (threadsRaw ?? []).slice(0, PAGE_SIZE);
  const hasNext = (threadsRaw ?? []).length > PAGE_SIZE;
  const hasPrev = page > 1;

  const activeSort = SORT_OPTIONS.find((s) => s.value === sort) ?? SORT_OPTIONS[0];

  // Helper to keep sort + category in the page nav URLs
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    params.set('sort', sort);
    if (category) params.set('category', category);
    if (p > 1) params.set('page', String(p));
    return `/forum/all?${params.toString()}`;
  };

  const { t, dir, locale } = await getT();
  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-4xl mx-auto">
        <Link href="/forum" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('forum.back')}
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-1">{t('forum.all_threads')}</h1>
            <p className="text-slate-600 text-sm">
              {t('forum.active_n', { n: threads?.length ?? 0 })}
            </p>
          </div>
          <Link
            href="/forum/new"
            className="flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors self-start"
          >
            <Plus className="w-4 h-4" />
            {t('forum.new_thread')}
          </Link>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
            <Filter className="w-4 h-4 text-slate-600" />
            <span className="text-sm text-slate-600">{t('forum.sort')}</span>
            <div className="relative group">
              <button className="flex items-center gap-1 text-sm text-[#15313f] font-medium">
                <activeSort.icon className="w-3.5 h-3.5 text-teal-800" />
                {t(activeSort.label)}
                <ChevronDown className="w-3 h-3 text-slate-600" />
              </button>
              <div className="absolute top-full start-0 mt-1 min-w-40 bg-white border border-slate-200 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                {SORT_OPTIONS.map((opt) => (
                  <Link
                    key={opt.value}
                    href={`/forum/all?sort=${opt.value}${category ? `&category=${category}` : ''}`}
                    className={`flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100 transition-colors ${
                      sort === opt.value ? 'text-teal-800' : 'text-slate-700'
                    }`}
                  >
                    <opt.icon className="w-3.5 h-3.5" />
                    {t(opt.label)}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <Link
              href={`/forum/all?sort=${sort}`}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors whitespace-nowrap ${
                !category
                  ? 'bg-teal-500/10 text-teal-800 border-teal-500/30'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {t('forum.all_categories')}
            </Link>
            {(categories ?? []).map((cat) => (
              <Link
                key={cat.id}
                href={`/forum/all?sort=${sort}&category=${cat.slug}`}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors whitespace-nowrap ${
                  category === cat.slug
                    ? 'bg-teal-500/10 text-teal-800 border-teal-500/30'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {categoryName(t, cat)}
                <span className="ms-1 text-slate-600">{cat.thread_count}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Thread list */}
        <div className="space-y-3">
          {(threads ?? []).map((th) => {
            const profile = th.profiles as unknown as { display_name: string; username: string } | null;
            const cat = th.forum_categories as unknown as { name: string; slug: string; icon: string } | null;
            return (
              <Link
                key={th.id}
                href={`/forum/thread/${th.id}`}
                className="group flex items-start gap-4 p-5 rounded-xl bg-white border border-slate-200 hover:border-teal-500/40 transition-all"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {th.is_pinned && (
                      <span className="text-xs bg-teal-500/10 text-teal-800 border border-teal-500/20 px-2 py-0.5 rounded-full">
                        {t('forum.pinned')}
                      </span>
                    )}
                    <span className="text-xs text-slate-600 flex items-center gap-1">
                      {cat ? categoryName(t, cat) : null}
                    </span>
                  </div>
                  <h2 className="font-semibold text-[#15313f] group-hover:text-teal-800 transition-colors truncate">
                    {th.title}
                  </h2>
                  <p className="text-slate-600 text-sm truncate mt-0.5">{th.body.slice(0, 120)}...</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-slate-600">
                    <span>{t('forum.by', { name: profile?.display_name ?? t('community.angler') })}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(th.updated_at).toLocaleDateString(locale === 'en' ? 'en-AE' : intlLocale(locale), { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0 text-xs text-slate-600">
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5" /> {th.reply_count}
                  </span>
                  <span className="flex items-center gap-1">
                    <ThumbsUp className="w-3.5 h-3.5" /> {th.upvotes}
                  </span>
                </div>
              </Link>
            );
          })}

          {(!threads || threads.length === 0) && (
            <div className="text-center py-16 text-slate-600">
              <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="mb-4">{page > 1 ? t('forum.no_more') : t('forum.none_found')}</p>
              {page === 1 && (
                <Link href="/forum/new" className="text-teal-800 hover:underline text-sm">
                  {t('forum.start_first')}
                </Link>
              )}
            </div>
          )}
        </div>

        {(hasPrev || hasNext) && (
          <nav className="flex items-center justify-between mt-8" aria-label={t('forum.pagination')}>
            <Link
              href={hasPrev ? pageHref(page - 1) : '#'}
              aria-disabled={!hasPrev}
              tabIndex={hasPrev ? 0 : -1}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm border transition-colors ${
                hasPrev
                  ? 'border-slate-200 text-slate-700 hover:border-teal-500/40 hover:text-[#15313f]'
                  : 'border-slate-200 text-slate-600 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" /> {t('forum.prev')}
            </Link>
            <span className="text-xs text-slate-600">{t('forum.page', { n: page })}</span>
            <Link
              href={hasNext ? pageHref(page + 1) : '#'}
              aria-disabled={!hasNext}
              tabIndex={hasNext ? 0 : -1}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm border transition-colors ${
                hasNext
                  ? 'border-slate-200 text-slate-700 hover:border-teal-500/40 hover:text-[#15313f]'
                  : 'border-slate-200 text-slate-600 cursor-not-allowed'
              }`}
            >
              {t('forum.next')} <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </Link>
          </nav>
        )}
      </div>
    </div>
  );
}
