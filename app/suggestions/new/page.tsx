'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Lightbulb, Loader2, Send, MessageCircle } from 'lucide-react';
import { getAuthHeaders, getSupabase } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

const CATEGORIES = ['feature', 'improvement', 'bug', 'content', 'other'];

export default function NewSuggestionPage() {
  const router = useRouter();
  const { t: tx, dir } = useT();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('feature');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      const { data: { user } } = await sb.auth.getUser();
      setUserId(user?.id ?? null);
      setAuthChecked(true);
    })();
  }, []);

  if (!authChecked) return (
    <div className="min-h-screen pt-14 flex items-center justify-center text-slate-600">
      <Loader2 className="w-5 h-5 animate-spin" />
    </div>
  );

  if (!userId) {
    return (
      <div dir={dir} className="min-h-screen pt-14 flex items-center justify-center px-4">
        <div className="max-w-md text-center bg-white border border-slate-200 rounded-2xl p-8">
          <Lightbulb className="w-10 h-10 text-amber-800 mx-auto mb-3" />
          <h1 className="text-[#15313f] font-serif tracking-tight text-lg mb-2">{tx('suggest2.signin_title')}</h1>
          <p className="text-slate-600 text-sm mb-5">{tx('suggest2.signin_text')}</p>
          <Link href="/login?next=/suggestions/new" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold">
            {tx('suggest2.sign_in')}
          </Link>
        </div>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const t = title.trim();
    if (!t || t.length < 5) { setError(tx('suggest2.err_short')); return; }
    if (t.length > 200) { setError(tx('suggest2.err_long')); return; }
    if (body.trim().length > 2000) { setError(tx('suggest2.err_body')); return; }

    setSubmitting(true);
    const res = await fetch('/api/suggestions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify({ title: t, body: body.trim() || null, category }),
    });
    const rawText = await res.text();
    setSubmitting(false);

    // Parse JSON safely
    let json: Record<string, unknown> = {};
    try { json = JSON.parse(rawText); } catch (_) { /* not JSON */ }

    if (res.ok) {
      router.push('/suggestions?sort=newest');
    } else {
      const fallback = rawText.slice(0, 200) || tx('suggest2.err_submit');
      const msg = String(json.error ?? json.message ?? fallback);
      const detail = json.code ? ` (${json.code})` : '';
      setError(msg + detail);
    }
  }

  return (
    <div dir={dir} className="min-h-screen pt-14">
      <div className="border-b border-slate-200 bg-white backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-4 py-6">
          <Link href="/suggestions" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm transition-colors mb-4">
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {tx('suggest2.back')}
          </Link>
          <h1 className="text-xl font-serif tracking-tight text-[#15313f] flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-800" />
            {tx('suggest2.title')}
          </h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        <form onSubmit={submit} className="space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Category */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">{tx('suggest2.category')}</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`text-start p-3 rounded-xl border transition-all ${
                    category === c
                      ? 'bg-teal-500/10 border-teal-500/30'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-sm font-semibold ${category === c ? 'text-teal-800' : 'text-[#15313f]'}`}>
                    {tx(`suggest2.cat_${c}`)}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">{tx(`suggest2.cat_${c}_desc`)}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label htmlFor="title" className="block text-xs font-medium text-slate-600 mb-1">{tx('suggest2.f_title')}</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 200))}
              placeholder={tx('suggest2.f_title_ph')}
              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-[#15313f] placeholder:text-slate-600 focus:outline-none focus:border-teal-500/40"
            />
            <p className="text-[11px] text-slate-600 mt-1">{title.length}/200</p>
          </div>

          {/* Body */}
          <div>
            <label htmlFor="body" className="block text-xs font-medium text-slate-600 mb-1">{tx('suggest2.f_description')}</label>
            <textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 2000))}
              placeholder={tx('suggest2.f_description_ph')}
              rows={5}
              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-[#15313f] placeholder:text-slate-600 focus:outline-none focus:border-teal-500/40 resize-none"
            />
            <p className="text-[11px] text-slate-600 mt-1">{body.length}/2000</p>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              href="/suggestions"
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:text-[#15313f] text-sm font-medium transition-colors"
            >
              {tx('suggest2.cancel')}
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {tx('suggest2.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
