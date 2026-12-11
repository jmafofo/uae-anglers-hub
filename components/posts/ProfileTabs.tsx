'use client';
import { formatDate } from '@/lib/i18n/time';
import { useT } from '@/components/I18nProvider';

import { useState } from 'react';
import Link from 'next/link';
import { Grid3X3, Trophy, MessageSquare, Reply, Camera } from 'lucide-react';
import PostGridWrapper from './PostGridWrapper';

interface WallRow {
  user_id: string;
  kind: 'catch' | 'thread' | 'comment';
  item_id: string;
  created_at: string;
  title: string;
  excerpt: string;
  photo_url: string | null;
  parent_id: string | null;
}

interface ProfileTabsProps {
  profile: { display_name?: string | null; username: string };
  posts: any[];
  wallItems: WallRow[];
}

export default function ProfileTabs({ profile, posts, wallItems }: ProfileTabsProps) {
  const { t } = useT();
  const firstName = profile.display_name?.split(' ')[0];
  const [tab, setTab] = useState<'posts' | 'catches' | 'activity'>('posts');

  return (
    <div>
      {/* Tab bar */}
      <div className="flex items-center justify-center gap-1 border-t border-slate-200 mb-4">
        {[
          { key: 'posts' as const, label: t('profile.tab_posts'), icon: Grid3X3 },
          { key: 'catches' as const, label: t('profile.tab_catches'), icon: Camera },
          { key: 'activity' as const, label: t('profile.tab_activity'), icon: Trophy },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold border-t-2 transition-colors ${
              tab === key
                ? 'text-[#15313f] border-teal-700'
                : 'text-slate-600 border-transparent hover:text-slate-700'
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'posts' && (
        <PostGridWrapper posts={posts} emptyMessage={firstName ? t('profile.no_posts_name', { name: firstName }) : t('profile.no_posts')} />
      )}

      {tab === 'catches' && (
        <div>
          {wallItems.filter((i) => i.kind === 'catch').length === 0 ? (
            <div className="text-center py-16 text-slate-600 rounded-2xl border border-dashed border-slate-200">
              <Camera className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>{t('profile.no_catches')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1 sm:gap-2">
              {wallItems
                .filter((i) => i.kind === 'catch')
                .map((item) => (
                  <Link key={item.item_id} href={`/catches/${item.item_id}`} className="relative aspect-square group overflow-hidden rounded-lg bg-white">
                    {item.photo_url ? (
                      <img src={item.photo_url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Camera className="w-8 h-8 text-slate-600" />
                      </div>
                    )}
                  </Link>
                ))}
            </div>
          )}
        </div>
      )}

      {tab === 'activity' && (
        <div>
          {!wallItems || wallItems.length === 0 ? (
            <div className="text-center py-16 text-slate-600 rounded-2xl border border-dashed border-slate-200">
              <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>{t('profile.no_activity')}</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {wallItems.map((item) => (
                <li key={`${item.kind}-${item.item_id}`}>
                  <WallItem item={item} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function WallItem({ item }: { item: WallRow }) {
  const { t, locale } = useT();
  const when = formatDate(item.created_at, locale);

  if (item.kind === 'catch') {
    return (
      <Link
        href={`/catches/${item.item_id}`}
        className="block rounded-xl bg-white border border-slate-200 hover:border-teal-500/30 transition-colors overflow-hidden"
      >
        {item.photo_url && (
          <div className="w-full h-44 bg-slate-100 overflow-hidden">
            <img src={item.photo_url} alt={item.title} className="w-full h-full object-cover" />
          </div>
        )}
        <div className="p-4 flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Camera className="w-3.5 h-3.5 text-teal-800" />
              <span className="text-[10px] uppercase tracking-wider text-teal-800 font-bold">{t('profile.kind_catch')}</span>
            </div>
            <p className="font-semibold text-[#15313f]">{item.title}</p>
            {item.excerpt && (
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.excerpt}</p>
            )}
          </div>
          <span className="text-xs text-slate-600 shrink-0">{when}</span>
        </div>
      </Link>
    );
  }

  if (item.kind === 'thread') {
    return (
      <Link
        href={`/forum/thread/${item.item_id}`}
        className="block p-4 rounded-xl bg-white border border-slate-200 hover:border-teal-500/30 transition-colors"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <MessageSquare className="w-3.5 h-3.5 text-teal-800" />
              <span className="text-[10px] uppercase tracking-wider text-teal-800 font-bold">{t('profile.kind_thread')}</span>
            </div>
            <p className="font-semibold text-[#15313f] line-clamp-1">{item.title}</p>
            {item.excerpt && (
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.excerpt}</p>
            )}
          </div>
          <span className="text-xs text-slate-600 shrink-0">{when}</span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/catches/${item.parent_id}`}
      className="block p-4 rounded-xl bg-white border border-slate-200 hover:border-teal-500/30 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Reply className="w-3.5 h-3.5 text-teal-800" />
            <span className="text-[10px] uppercase tracking-wider text-teal-800 font-bold">{item.title}</span>
          </div>
          {item.excerpt && (
            <p className="text-sm text-slate-700 italic border-s-2 border-slate-200 ps-3 mt-1 line-clamp-3">
              &ldquo;{item.excerpt}&rdquo;
            </p>
          )}
        </div>
        <span className="text-xs text-slate-600 shrink-0">{when}</span>
      </div>
    </Link>
  );
}
