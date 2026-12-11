'use client';
import { categoryName, tagErrorText, forumErrorText } from '@/lib/i18n/forum';
import { useT } from '@/components/I18nProvider';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Send, Eye, UserCheck, Lock } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { parseTags, TAG_MAX_COUNT, TAG_MAX_LENGTH, TAG_RE } from '@/lib/forum';

const VISIBILITY_OPTIONS = [
  { value: 'public', label: 'forum.vis_public_label', desc: 'forum.vis_public_desc', icon: Eye },
  { value: 'followers', label: 'forum.vis_followers_label', desc: 'forum.vis_followers_desc', icon: UserCheck },
  { value: 'private', label: 'forum.vis_private_label', desc: 'forum.vis_private_desc', icon: Lock },
];

function NewThreadForm() {
  const { t, dir } = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preCategory = searchParams.get('category') ?? '';

  const [categories, setCategories] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', body: '', category_id: preCategory, tags: '', visibility: 'public' });
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const sb = getSupabase();
      const [{ data: { user } }, { data: cats }] = await Promise.all([
        sb.auth.getUser(),
        sb.from('forum_categories').select('id, name, slug').order('created_at'),
      ]);
      if (!user) { router.push('/login'); return; }
      setUserId(user.id);
      setCategories(cats ?? []);
      if (!preCategory && cats?.[0]) setForm((f) => ({ ...f, category_id: cats[0].id }));
    }
    load();
  }, [router, preCategory]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.title.trim() || !form.body.trim() || !form.category_id || !userId) {
      setError(t('forum.fill_required'));
      return;
    }
    const { tags, error: tagError } = parseTags(form.tags);
    if (tagError) {
      setError(tagErrorText(t, form.tags, TAG_MAX_COUNT, TAG_MAX_LENGTH, TAG_RE) ?? tagError);
      return;
    }

    setPosting(true);

    const { error: insertError } = await getSupabase()
      .from('forum_threads')
      .insert({
        user_id: userId,
        category_id: form.category_id,
        title: form.title.trim(),
        body: form.body.trim(),
        tags,
        visibility: form.visibility,
      });

    if (insertError) {
      console.error('Thread insert error:', insertError);
      setError(forumErrorText(t, insertError) ?? insertError.message ?? t('forum.post_failed'));
      setPosting(false);
      return;
    }

    const cat = categories.find((c) => c.id === form.category_id);
    router.push(cat?.slug ? `/forum/${cat.slug}` : '/forum');
  }

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-2xl mx-auto">
        <Link href="/forum" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('forum.back')}
        </Link>
        <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-8">{t('forum.start_new')}</h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('forum.f_category')}</label>
            <select
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              required
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] outline-none text-sm"
            >
              {categories.map((c) => <option key={c.id} value={c.id}>{categoryName(t, c)}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('forum.f_title')}</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={t('forum.f_title_ph')}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('forum.f_body')}</label>
            <textarea
              required
              rows={8}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              placeholder={t('forum.f_body_ph')}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm resize-none"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('forum.f_tags')}</label>
            <input
              type="text"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder={t('forum.f_tags_ph')}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm"
            />
            <p className="text-xs text-slate-600 mt-1.5">
              Up to {TAG_MAX_COUNT} tags · {TAG_MAX_LENGTH} chars each · lowercase, digits and hyphens only
            </p>
          </div>

          <div>
            <label className="block text-sm text-slate-700 mb-2">{t('forum.f_who')}</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {VISIBILITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = form.visibility === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setForm({ ...form, visibility: opt.value })}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border text-start transition-all ${
                      active
                        ? 'border-teal-700 bg-teal-500/10'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'text-teal-800' : 'text-slate-600'}`} />
                    <div className="text-center">
                      <p className={`text-sm font-semibold ${active ? 'text-teal-800' : 'text-[#15313f]'}`}>{t(opt.label)}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{t(opt.desc)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={posting || !form.title.trim() || !form.body.trim()}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold transition-colors"
          >
            <Send className="w-4 h-4 rtl:-scale-x-100" />
            {posting ? t('forum.posting') : t('forum.post_thread')}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function NewThreadPage() {
  const { t } = useT();
  return (
    <Suspense fallback={<div className="min-h-screen pt-20 flex items-center justify-center text-slate-600">{t('community.loading')}</div>}>
      <NewThreadForm />
    </Suspense>
  );
}
