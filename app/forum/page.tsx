import { categoryName, categoryDescription } from '@/lib/i18n/forum';
import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageSquare, Plus, ChevronRight, TrendingUp } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import GoogleAd from '@/components/GoogleAd';

export async function generateMetadata(): Promise<Metadata> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: categories } = await supabase
    .from('forum_categories')
    .select('id')
    .limit(1);

  const isEmpty = !categories || categories.length === 0;

  return {
    title: 'UAE Fishing Forum — Tips, Spots & Community Discussion',
    description:
      'Join the UAEAngler forum. Discuss fishing spots, share catch reports, gear reviews, tournament news and UAE fishing regulations.',
    alternates: {
      canonical: 'https://uaeangler.com/forum',
    },
    ...(isEmpty && { robots: { index: false, follow: true } }),
  };
}

export const revalidate = 60;

export default async function ForumPage() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: categories } = await supabase
    .from('forum_categories')
    .select('*')
    .order('created_at');

  const { t, dir } = await getT();
  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-3xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-serif tracking-tight text-[#15313f] mb-1">{t('forum.title')}</h1>
            <p className="text-slate-600">{t('forum.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block max-w-[300px]">
              <GoogleAd format="rectangle" />
            </div>
            <Link
              href="/forum/all"
              className="flex items-center gap-2 bg-white hover:bg-slate-100 border border-slate-200 text-[#15313f] px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors"
            >
              <TrendingUp className="w-4 h-4 text-amber-800" />
              {t('forum.all_threads')}
            </Link>
            <Link
              href="/forum/new"
              className="flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t('forum.new_thread')}
            </Link>
          </div>
        </div>

        <div className="space-y-3">
          {(categories ?? []).map((cat) => (
            <Link
              key={cat.id}
              href={`/forum/${cat.slug}`}
              className="group flex items-center gap-4 p-5 rounded-xl bg-white border border-slate-200 hover:border-teal-500/40 transition-all"
            >
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold text-[#15313f] group-hover:text-teal-800 transition-colors">
                  {categoryName(t, cat)}
                </h2>
                <p className="text-slate-600 text-sm mt-0.5">{categoryDescription(t, cat)}</p>
              </div>
              <div className="text-end shrink-0">
                <div className="text-[#15313f] font-semibold">{cat.thread_count}</div>
                <div className="text-slate-600 text-xs">{t('forum.threads')}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-teal-800 transition-colors shrink-0 rtl:rotate-180" />
            </Link>
          ))}
        </div>

        {(!categories || categories.length === 0) && (
          <div className="text-center py-16 text-slate-600">
            <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>{t('forum.setting_up')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
