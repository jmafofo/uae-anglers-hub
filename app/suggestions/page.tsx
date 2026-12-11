'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Lightbulb, ThumbsUp, Plus, Loader2, Filter, ArrowUpDown, CheckCircle2, Clock, Eye, ClipboardList, XCircle, Trash2 } from 'lucide-react';
import { getSupabase, getAuthHeaders } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';
import { longAgo } from '@/lib/i18n/time';

export default function SuggestionsPageWrapper() {
  return (
    <Suspense fallback={
      <div className="min-h-screen pt-14 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    }>
      <SuggestionsPage />
    </Suspense>
  );
}

interface Suggestion {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  category: 'feature' | 'bug' | 'improvement' | 'content' | 'other';
  status: 'pending' | 'under_review' | 'planned' | 'implemented' | 'declined';
  votes: number;
  created_at: string;
  profiles: { id: string; username: string; display_name: string | null; avatar_url: string | null } | null;
}

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  pending:       { icon: <Clock className="w-3 h-3" />,       color: 'text-slate-600',     bg: 'bg-gray-500/10' },
  under_review:  { icon: <Eye className="w-3 h-3" />,         color: 'text-amber-800',    bg: 'bg-amber-500/10' },
  planned:       { icon: <ClipboardList className="w-3 h-3" />, color: 'text-teal-800',   bg: 'bg-teal-500/10' },
  implemented:   { icon: <CheckCircle2 className="w-3 h-3" />,  color: 'text-teal-800',  bg: 'bg-teal-500/10' },
  declined:      { icon: <XCircle className="w-3 h-3" />,       color: 'text-red-700',      bg: 'bg-red-500/10' },
};

const CATEGORY_CONFIG: Record<string, { color: string; bg: string }> = {
  feature:     { color: 'text-teal-800',    bg: 'bg-teal-500/10' },
  bug:         { color: 'text-red-700',     bg: 'bg-red-500/10' },
  improvement: { color: 'text-teal-800',    bg: 'bg-teal-500/10' },
  content:     { color: 'text-amber-800',   bg: 'bg-amber-500/10' },
  other:       { color: 'text-slate-600',    bg: 'bg-gray-500/10' },
};

function SuggestionsPage() {
  const router = useRouter();
  const { t, dir, locale } = useT();
  const searchParams = useSearchParams();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [myVotes, setMyVotes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeStatus = searchParams.get('status') ?? 'all';
  const activeCategory = searchParams.get('category') ?? 'all';
  const activeSort = searchParams.get('sort') ?? 'votes';

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const params = new URLSearchParams();
    if (activeStatus !== 'all') params.set('status', activeStatus);
    if (activeCategory !== 'all') params.set('category', activeCategory);
    params.set('sort', activeSort);

    const res = await fetch(`/api/suggestions?${params.toString()}`, { headers: await getAuthHeaders() });
    if (res.ok) {
      const json = await res.json();
      setSuggestions(json.suggestions ?? []);
      setMyVotes(new Set(json.myVotes ?? []));
    } else {
      const text = await res.text().catch(() => t('suggest2.load_failed'));
      setLoadError(text.slice(0, 200));
    }
    setLoading(false);
  }, [activeStatus, activeCategory, activeSort, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      const { data: { user } } = await sb.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: prof } = await sb.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
        setIsAdmin(!!prof?.is_admin);
      }
    })();
  }, []);

  async function toggleVote(id: string) {
    if (!userId) { router.push('/login?next=/suggestions'); return; }
    setVotingId(id);
    const voted = myVotes.has(id);
    const res = await fetch(`/api/suggestions/${id}/vote`, {
      method: voted ? 'DELETE' : 'POST',
      headers: await getAuthHeaders(),
    });
    setVotingId(null);
    if (res.ok) {
      setMyVotes((prev) => {
        const next = new Set(prev);
        if (voted) next.delete(id); else next.add(id);
        return next;
      });
      setSuggestions((prev) => prev.map((s) => {
        if (s.id !== id) return s;
        return { ...s, votes: voted ? s.votes - 1 : s.votes + 1 };
      }));
    }
  }

  async function deleteSuggestion(id: string) {
    if (!confirm(t('suggest2.confirm_delete'))) return;
    setDeletingId(id);
    const res = await fetch(`/api/suggestions/${id}`, {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    setDeletingId(null);
    if (res.ok) {
      setSuggestions((prev) => prev.filter((s) => s.id !== id));
    } else {
      const json = await res.json().catch(() => ({}));
      alert(json.error || t('suggest2.delete_failed'));
    }
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch(`/api/suggestions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setSuggestions((prev) => prev.map((s) => s.id === id ? { ...s, status: status as Suggestion['status'] } : s));
      if ((await res.json()).notified === false) alert(t('suggest2.not_notified'));
    } else {
      alert(t('suggest2.status_failed'));
    }
  }

  function setFilter(key: string, value: string) {
    const p = new URLSearchParams(searchParams.toString());
    if (value === 'all') p.delete(key); else p.set(key, value);
    router.replace(`/suggestions?${p.toString()}`);
  }

  return (
    <div dir={dir} className="min-h-screen pt-14">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-serif tracking-tight text-[#15313f] flex items-center gap-2">
                <Lightbulb className="w-6 h-6 text-amber-800" />
                {t('suggest2.board_title')}
              </h1>
              <p className="text-slate-600 text-sm mt-1 max-w-lg">
                {t('suggest2.board_intro')}
              </p>
            </div>
            <Link
              href="/suggestions/new"
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t('suggest2.submit')}
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-2">
            <Filter className="w-3.5 h-3.5 text-slate-600" />
            <select
              value={activeStatus}
              onChange={(e) => setFilter('status', e.target.value)}
              className="bg-transparent text-sm text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="all">{t('suggest2.all_statuses')}</option>
              {Object.keys(STATUS_CONFIG).map((k) => (
                <option key={k} value={k}>{t(`suggest2.st_${k}`)}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-2">
            <Filter className="w-3.5 h-3.5 text-slate-600" />
            <select
              value={activeCategory}
              onChange={(e) => setFilter('category', e.target.value)}
              className="bg-transparent text-sm text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="all">{t('suggest2.all_categories')}</option>
              {Object.keys(CATEGORY_CONFIG).map((k) => (
                <option key={k} value={k}>{t(`suggest2.c_${k}`)}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => setFilter('sort', activeSort === 'votes' ? 'newest' : 'votes')}
            className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 hover:text-[#15313f] transition-colors"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {activeSort === 'votes' ? t('suggest2.most_popular') : t('suggest2.newest')}
          </button>
        </div>

        {/* List */}
        {loadError && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-sm">
            {loadError}
          </div>
        )}
        {loading ? (
          <div className="py-20 text-center text-slate-600">
            <Loader2 className="w-5 h-5 animate-spin inline" />
          </div>
        ) : suggestions.length === 0 ? (
          <div className="py-20 text-center">
            <Lightbulb className="w-12 h-12 mx-auto mb-4 text-slate-600" />
            <p className="text-[#15313f] font-semibold text-lg">{t('suggest2.none')}</p>
            <p className="text-slate-600 text-sm mt-1">{t('suggest2.be_first')}</p>
            <Link
              href="/suggestions/new"
              className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t('suggest2.submit')}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {suggestions.map((s) => {
              const voted = myVotes.has(s.id);
              const statusCfg = STATUS_CONFIG[s.status];
              const catCfg = CATEGORY_CONFIG[s.category];
              return (
                <div
                  key={s.id}
                  className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-slate-200 hover:border-teal-700 transition-colors"
                >
                  {/* Vote column */}
                  <button
                    onClick={() => toggleVote(s.id)}
                    disabled={votingId === s.id}
                    className={`shrink-0 flex flex-col items-center gap-1 w-14 py-2 rounded-xl border transition-colors ${
                      voted
                        ? 'bg-teal-500/10 border-teal-500/30 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-[#15313f] hover:bg-slate-100'
                    }`}
                  >
                    {votingId === s.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ThumbsUp className={`w-4 h-4 ${voted ? 'fill-current' : ''}`} />
                    )}
                    <span className="text-xs font-bold">{s.votes}</span>
                  </button>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide ${catCfg.bg} ${catCfg.color}`}>
                        {t(`suggest2.c_${s.category}`)}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide ${statusCfg.bg} ${statusCfg.color}`}>
                        {statusCfg.icon}
                        {t(`suggest2.st_${s.status}`)}
                      </span>
                    </div>
                    <h3 className="text-[#15313f] font-semibold text-sm">{s.title}</h3>
                    {s.body && (
                      <p className="text-slate-600 text-sm mt-1 line-clamp-2">{s.body}</p>
                    )}
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-[11px] text-slate-600">
                        {t('suggest2.by', { name: s.profiles?.display_name ?? s.profiles?.username ?? t('suggest2.angler') })} · {longAgo(s.created_at, locale)}
                      </span>
                      {(isAdmin || s.user_id === userId) && (
                        <button
                          onClick={() => deleteSuggestion(s.id)}
                          disabled={deletingId === s.id}
                          className="text-[11px] text-slate-600 hover:text-red-700 flex items-center gap-1 transition-colors"
                        >
                          {deletingId === s.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                          {t('suggest2.delete')}
                        </button>
                      )}
                      {isAdmin && (
                        <select
                          value={s.status}
                          onChange={(e) => updateStatus(s.id, e.target.value)}
                          className="bg-white border border-slate-200 rounded-md px-2 py-0.5 text-[11px] text-slate-600 focus:outline-none cursor-pointer"
                        >
                          {Object.keys(STATUS_CONFIG).map((k) => (
                            <option key={k} value={k}>{t(`suggest2.st_${k}`)}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
