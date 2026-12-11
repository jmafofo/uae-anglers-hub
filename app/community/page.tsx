import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Users, MessageSquare, MessageCircle, ChevronRight, Rss, ArrowRight, Eye, Lock, UserCheck, Camera, TrendingUp } from 'lucide-react';
import PageHero from '@/components/PageHero';
import OnlineNow from '@/components/OnlineNow';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

export const metadata: Metadata = {
  title: 'Community',
  description:
    'The UAE angling community hub. Follow other anglers, read the forum, send messages and browse the latest catches from across the Emirates.',
  alternates: {
    canonical: 'https://uaeangler.com/community',
  },
};

export const revalidate = 60;

const SECTIONS = [
  {
    href: '/community/feed',
    icon: Rss,
    label: 'community.sec_feed',
    desc: 'community.sec_feed_desc',
    accent: 'teal',
  },
  {
    href: '/forum',
    icon: MessageSquare,
    label: 'community.sec_forum',
    desc: 'community.sec_forum_desc',
    accent: 'blue',
  },
  {
    href: '/community/messages',
    icon: MessageCircle,
    label: 'community.sec_messages',
    desc: 'community.sec_messages_desc',
    accent: 'indigo',
  },
  {
    href: '/catches',
    icon: Camera,
    label: 'community.sec_catches',
    desc: 'community.sec_catches_desc',
    accent: 'green',
  },
];

const ACCENT: Record<string, { bg: string; border: string; icon: string; badge: string }> = {
  teal:   { bg: 'bg-teal-500/10',   border: 'border-teal-500/20',   icon: 'text-teal-800',   badge: 'bg-teal-500/10 text-teal-800 border-teal-500/20' },
  blue:   { bg: 'bg-teal-500/10',   border: 'border-teal-500/20',   icon: 'text-teal-800',   badge: 'bg-teal-500/10 text-teal-800 border-teal-500/20' },
  indigo: { bg: 'bg-teal-500/10', border: 'border-teal-500/20', icon: 'text-teal-800', badge: 'bg-teal-500/10 text-teal-800 border-teal-500/20' },
  green:  { bg: 'bg-teal-500/10',  border: 'border-teal-500/20',  icon: 'text-teal-800',  badge: 'bg-teal-500/10 text-teal-800 border-teal-500/20' },
};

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

export default async function CommunityPage() {
  const supabase = await getSupabaseServer();
  const { t, dir } = await getT();

  // Fetch recent catches for the preview strip
  const { data: recentCatches } = await supabase
    .from('catches')
    .select('id, species, emirate, caught_at, photo_url, profiles(display_name, username)')
    .eq('is_public', true)
    .order('caught_at', { ascending: false })
    .limit(4);

  // Fetch recent forum threads (public + own private/followers)
  const { data: recentThreads } = await supabase
    .from('forum_threads')
    .select('id, title, created_at, visibility, profiles!forum_threads_user_id_fkey(display_name)')
    .order('created_at', { ascending: false })
    .limit(4);

  // Fetch trending threads (high engagement in last 7 days, fallback to recent)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  let { data: trendingThreads } = await supabase
    .from('forum_threads')
    .select('id, title, upvotes, reply_count, created_at, profiles!forum_threads_user_id_fkey(display_name)')
    .gte('created_at', sevenDaysAgo)
    .order('upvotes', { ascending: false })
    .order('reply_count', { ascending: false })
    .limit(4);

  // Fallback: if nothing is trending this week, show the most recent threads
  if (!trendingThreads || trendingThreads.length === 0) {
    const { data: recentFallback } = await supabase
      .from('forum_threads')
      .select('id, title, upvotes, reply_count, created_at, profiles!forum_threads_user_id_fkey(display_name)')
      .order('created_at', { ascending: false })
      .limit(4);
    trendingThreads = recentFallback;
  }

  // Fetch trending categories (show all that exist — thread_count may not be backfilled)
  const { data: trendingCategories } = await supabase
    .from('forum_categories')
    .select('id, name, slug, icon, thread_count')
    .order('thread_count', { ascending: false })
    .limit(4);

  return (
    <div dir={dir} className="min-h-screen pb-16">
      <PageHero eyebrow={t('community.title')} title={t('community.hero_title')} intro={t('community.hero_intro')} photo={{ src: '/strips/marbella-resort-area.jpg', alt: 'Khalid Lagoon, Sharjah', caption: 'Khalid Lagoon, Sharjah' }} />
      <div className="mx-auto max-w-6xl px-4 pt-10">
        <OnlineNow className="mb-8 lg:hidden" />

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Main content */}
          <div className="flex-1 min-w-0">
            {/* 4 section cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-14">
              {SECTIONS.map(({ href, icon: Icon, label, desc, accent }) => {
                const a = ACCENT[accent];
                return (
                  <Link
                    key={href}
                    href={href}
                    className="group flex items-center gap-4 p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-500/30 hover:bg-slate-100 transition-all"
                  >
                    <div className={`w-11 h-11 rounded-xl ${a.bg} border ${a.border} flex items-center justify-center shrink-0`}>
                      <Icon className={`w-5 h-5 ${a.icon}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-[#15313f] group-hover:text-teal-800 transition-colors">{t(label)}</p>
                      <p className="text-sm text-slate-600 truncate">{t(desc)}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-teal-800 transition-colors shrink-0 rtl:rotate-180" />
                  </Link>
                );
              })}
            </div>

            {/* Recent activity — two columns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">

              {/* Recent catches */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-widest">{t('community.recent_catches')}</h2>
                  <Link href="/catches" className="text-xs text-teal-800 hover:text-teal-800 transition-colors flex items-center gap-1">
                    {t('community.all_catches')} <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                  </Link>
                </div>
                <div className="space-y-3">
                  {!recentCatches || recentCatches.length === 0 ? (
                    <div className="py-8 text-center rounded-xl bg-white border border-slate-200">
                      <Camera className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                      <p className="text-sm text-slate-600">{t('community.no_catches')}</p>
                      <Link href="/log-catch" className="text-xs text-teal-800 hover:underline mt-1 block">{t('community.log_catch')}</Link>
                    </div>
                  ) : (
                    recentCatches.map((c) => {
                      const profile = c.profiles as unknown as { display_name: string; username: string } | null;
                      return (
                        <Link key={c.id} href={`/catches/${c.id}`} className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300">
                          {c.photo_url
                            // eslint-disable-next-line @next/next/no-img-element
                            ? <img src={c.photo_url} alt="" loading="lazy" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                            : <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100"><Camera className="h-5 w-5 text-slate-600" strokeWidth={1.5} /></div>}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[#15313f] truncate">{c.species}</p>
                            <p className="text-xs text-slate-600">
                              {profile?.display_name ?? t('community.angler')}{c.emirate ? ` · ${c.emirate}` : ''}
                            </p>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Recent forum threads */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-widest">{t('community.forum_activity')}</h2>
                  <Link href="/forum/all" className="text-xs text-teal-800 hover:text-teal-800 transition-colors flex items-center gap-1">
                    {t('community.all_threads')} <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                  </Link>
                </div>
                <div className="space-y-3">
                  {!recentThreads || recentThreads.length === 0 ? (
                    <div className="py-8 text-center rounded-xl bg-white border border-slate-200">
                      <MessageSquare className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                      <p className="text-sm text-slate-600">{t('community.no_threads')}</p>
                      <Link href="/forum/new" className="text-xs text-teal-800 hover:underline mt-1 block">{t('community.new_thread')}</Link>
                      <Link href="/forum/all" className="text-xs text-slate-600 hover:underline mt-1 block">{t('community.browse_topics_arrow')}</Link>
                    </div>
                  ) : (
                    recentThreads.map((th) => {
                      const profile = th.profiles as unknown as { display_name: string } | null;
                      return (
                        <Link
                          key={th.id}
                          href={`/forum/thread/${th.id}`}
                          className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200 hover:border-teal-500/30 transition-colors group"
                        >
                          <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0 mt-0.5">
                            <MessageSquare className="w-4 h-4 text-teal-800" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[#15313f] group-hover:text-teal-800 transition-colors line-clamp-1">{th.title}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="text-xs text-slate-600">{profile?.display_name ?? t('community.angler')}</p>
                              {th.visibility !== 'public' && (
                                <span className="flex items-center gap-1 text-xs text-slate-600">
                                  {VISIBILITY_ICON[th.visibility]}
                                  <span>{t(`forum.vis_${th.visibility}`)}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* Sidebar — Trending */}
          <div className="lg:w-80 shrink-0 space-y-4">
            <OnlineNow className="hidden lg:block" />

            <div className="rounded-2xl bg-white border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-[#15313f] mb-5">{t('community.trending')}</h3>

              {/* Build a list of up to 4 items: threads first, then categories to fill */}
              {(() => {
                const threadItems = (trendingThreads ?? []).slice(0, 4).map((th, i) => {
                  const profile = th.profiles as unknown as { display_name: string } | null;
                  return {
                    key: th.id,
                    href: `/forum/thread/${th.id}`,
                    rank: i + 1,
                    title: th.title,
                    meta: `${profile?.display_name ?? t('community.angler')} · ${t('forum.replies_n', { n: th.reply_count })} · ${t('forum.upvotes_n', { n: th.upvotes })}`,
                    accent: 'teal' as const,
                  };
                });

                const catItems = (trendingCategories ?? []).slice(0, 4).map((cat, i) => ({
                  key: cat.id,
                  href: `/forum/${cat.slug}`,
                  rank: threadItems.length + i + 1,
                  title: cat.name,
                  meta: t('forum.threads_n', { n: cat.thread_count ?? 0 }),
                  accent: 'amber' as const,
                }));

                const items = [...threadItems, ...catItems].slice(0, 4);

                if (items.length === 0) {
                  return (
                    <div className="text-center py-8">
                      <TrendingUp className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                      <p className="text-sm text-slate-600">{t('community.no_trending')}</p>
                      <Link href="/forum/new" className="text-xs text-teal-800 hover:underline mt-2 block">{t('community.start_first')}</Link>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3">
                    {items.map((item) => (
                      <Link
                        key={item.key}
                        href={item.href}
                        className={`group block p-3.5 rounded-xl border transition-all ${
                          item.accent === 'teal'
                            ? 'bg-white border-teal-500/15 hover:border-teal-400/40'
                            : 'bg-white border-amber-500/15 hover:border-amber-400/40'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className={`text-xs font-bold shrink-0 mt-0.5 ${item.rank <= 3 ? 'text-teal-800' : 'text-slate-600'}`}>
                            {item.rank}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium line-clamp-2 leading-snug transition-colors ${
                              item.accent === 'teal'
                                ? 'text-[#15313f] group-hover:text-teal-800'
                                : 'text-[#15313f] group-hover:text-amber-800'
                            }`}>
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-600 mt-1">{item.meta}</p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                );
              })()}

              <Link
                href="/forum/all"
                className="mt-5 pt-4 border-t border-slate-200 text-xs text-teal-800 hover:text-teal-800 transition-colors flex items-center justify-center gap-1"
              >
                {t('community.browse_topics')} <ArrowRight className="w-3 h-3 rtl:rotate-180" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
