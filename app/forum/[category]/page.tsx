import { intlLocale } from '@/lib/i18n/config';
import { categoryName, categoryDescription } from '@/lib/i18n/forum';
import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus, MessageSquare, ThumbsUp, Clock, Eye, Lock, UserCheck, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import CategorySubscribeButton from '@/components/CategorySubscribeButton';

const PAGE_SIZE = 20;

interface PageProps {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category } = await params;
  return {
    title: `UAE Fishing Forum — ${category.replace(/-/g, ' ')}`,
  };
}

// Force fresh render on every request — otherwise a user who just
// posted a thread would land on a cached snapshot that predates
// their insert and think the thread vanished.
export const dynamic = 'force-dynamic';

const VISIBILITY_ICON: Record<string, React.ReactNode> = {
  public: <Eye className="w-3 h-3 text-slate-600" />,
  followers: <UserCheck className="w-3 h-3 text-amber-800" />,
  private: <Lock className="w-3 h-3 text-rose-700" />,
};

async function getSupabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {},
      },
    }
  );
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  const { category: slug } = await params;
  const { page: pageStr } = await searchParams;
  const page = Math.max(1, Number(pageStr) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const supabase = await getSupabaseServer();

  const { data: cat } = await supabase
    .from('forum_categories')
    .select('*')
    .eq('slug', slug)
    .single();

  if (!cat) notFound();

  // Auth-aware thread fetch — RLS handles visibility filtering automatically.
  // We fetch one extra row to detect whether there's a next page without
  // a separate COUNT query.
  const { data: threadsRaw, error: threadsError } = await supabase
    .from('forum_threads')
    .select('*')
    .eq('category_id', cat.id)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false })
    .range(offset, offset + PAGE_SIZE);

  if (threadsError) {
    console.error('Category thread fetch error:', threadsError);
  }

  const threads = (threadsRaw ?? []).slice(0, PAGE_SIZE);
  const hasNext = (threadsRaw ?? []).length > PAGE_SIZE;
  const hasPrev = page > 1;

  // Fetch author profiles separately so a join failure doesn't hide threads
  const authorIds = [...new Set(threads.map((t) => t.user_id))];
  const { data: profilesData } = authorIds.length
    ? await supabase.from('profiles').select('id, display_name, username').in('id', authorIds)
    : { data: [] };
  const profileMap = new Map(
    (profilesData ?? []).map((p) => [p.id, p as { display_name: string; username: string }])
  );

  const { t, dir, locale } = await getT();
  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-3xl mx-auto">
        <Link href="/forum" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('forum.back')}
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex min-w-0 items-center gap-3">
            <div>
              <h1 className="text-2xl font-serif tracking-tight text-[#15313f]">{categoryName(t, cat)}</h1>
              <p className="text-slate-600 text-sm">{categoryDescription(t, cat)}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CategorySubscribeButton categoryId={cat.id} />
            <Link
              href={`/forum/new?category=${cat.id}`}
              className="flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t('forum.new_thread')}
            </Link>
          </div>
        </div>

        <div className="space-y-3">
          {(threads ?? []).map((th) => (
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
                  <h2 className="font-semibold text-[#15313f] group-hover:text-teal-800 transition-colors truncate">
                    {th.title}
                  </h2>
                </div>
                <p className="text-slate-600 text-sm truncate">{th.body.slice(0, 100)}...</p>
                <div className="flex items-center gap-4 mt-2 text-xs text-slate-600">
                  <span>{t('forum.by', { name: profileMap.get(th.user_id)?.display_name ?? t('community.angler') })}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(th.updated_at).toLocaleDateString(locale === 'en' ? 'en-AE' : intlLocale(locale), { day: 'numeric', month: 'short' })}
                  </span>
                  {th.visibility !== 'public' && (
                    <span className="flex items-center gap-1">
                      {VISIBILITY_ICON[th.visibility]}
                      {t(`forum.vis_${th.visibility}`)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0 text-xs text-slate-600">
                <span className="flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" /> {th.reply_count}
                </span>
                <span className="flex items-center gap-1">
                  <ThumbsUp className="w-3.5 h-3.5" /> {th.upvotes}
                </span>
                <span className="flex items-center gap-1 text-teal-800 group-hover:text-teal-800 transition-colors mt-1">
                  {t('forum.view')} <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                </span>
              </div>
            </Link>
          ))}

          {(!threads || threads.length === 0) && (
            <div className="text-center py-16 text-slate-600">
              <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="mb-4">{page > 1 ? t('forum.no_more') : t('forum.none_yet')}</p>
              {page === 1 && (
                <Link href={`/forum/new?category=${cat.id}`} className="text-teal-800 hover:underline text-sm">
                  {t('forum.post_first')}
                </Link>
              )}
            </div>
          )}
        </div>

        {(hasPrev || hasNext) && (
          <nav className="flex items-center justify-between mt-8" aria-label={t('forum.pagination')}>
            <Link
              href={hasPrev ? `/forum/${slug}?page=${page - 1}` : '#'}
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
              href={hasNext ? `/forum/${slug}?page=${page + 1}` : '#'}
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
