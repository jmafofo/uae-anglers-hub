'use client';
import { forumErrorText } from '@/lib/i18n/forum';
import { intlLocale } from '@/lib/i18n/config';
import { useT } from '@/components/I18nProvider';
import ShareLinks from '@/components/ShareLinks';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, MapPin, MessageSquare, Send, Pencil, Trash2, Check, X, Camera } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { renderBodyWithMentions } from '@/lib/forum';
import ReportButton from '@/components/ReportButton';

interface CatchRow {
  id: string;
  user_id: string;
  species: string;
  weight_kg: number | null;
  length_cm: number | null;
  location_name: string | null;
  emirate: string | null;
  photo_url: string | null;
  photo_urls: string[] | null;
  caught_at: string;
  bait: string | null;
  notes: string | null;
  comment_count: number;
  is_public: boolean | null;
  profiles: { display_name: string; username: string } | null;
}

interface Comment {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  profiles: { display_name: string; username: string };
}

export default function CatchDetailPage() {
  const { t, dir, locale } = useT();
  const dateTag = locale === 'en' ? 'en-AE' : intlLocale(locale);
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<CatchRow | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [posting, setPosting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);

  // Edit state for comments
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [saveBusy, setSaveBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const sb = getSupabase();
      const { data: { user } } = await sb.auth.getUser();
      setUserId(user?.id ?? null);
      if (user) {
        const [{ data: me }, { data: blocks }] = await Promise.all([
          sb.from('profiles').select('is_admin').eq('id', user.id).maybeSingle(),
          sb.from('blocked_users').select('blocked_id').eq('blocker_id', user.id),
        ]);
        setIsAdmin(Boolean(me?.is_admin));
        setBlockedIds(new Set((blocks ?? []).map((b: { blocked_id: string }) => b.blocked_id)));
      }

      const { data: catchRow, error: catchErr } = await sb
        .from('catches')
        .select('*, profiles(display_name, username)')
        .eq('id', id)
        .single();
      if (catchErr || !catchRow) {
        setError(t('catches.not_found_dot'));
        setLoading(false);
        return;
      }
      setC(catchRow as CatchRow);

      const { data: comments } = await sb
        .from('catch_comments')
        .select('*, profiles!catch_comments_user_id_fkey(display_name, username)')
        .eq('catch_id', id)
        .order('created_at');
      setComments((comments ?? []) as Comment[]);
      setLoading(false);
    }
    load();
  }, [id]);

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    setCommentError(null);
    if (!newComment.trim() || !userId) { if (!userId) router.push('/login'); return; }
    setPosting(true);
    const sb = getSupabase();
    const { data, error: insertErr } = await sb.from('catch_comments')
      .insert({ catch_id: id, user_id: userId, body: newComment.trim() })
      .select('*, profiles!catch_comments_user_id_fkey(display_name, username)').single();
    setPosting(false);
    if (insertErr) {
      setCommentError(forumErrorText(t, insertErr) ?? insertErr.message ?? t('catches.comment_failed'));
      return;
    }
    if (data) {
      setComments((cs) => [...cs, data as Comment]);
      setNewComment('');
      // The DB trigger updates comment_count, but reflect it locally too.
      setC((cur) => cur ? { ...cur, comment_count: cur.comment_count + 1 } : cur);
    }
  }

  async function saveEdit(commentId: string) {
    if (!editDraft.trim()) return;
    setSaveBusy(true);
    const sb = getSupabase();
    const { data, error: updErr } = await sb
      .from('catch_comments')
      .update({ body: editDraft.trim() })
      .eq('id', commentId)
      .select('edited_at')
      .single();
    setSaveBusy(false);
    if (updErr) { setCommentError(updErr.message); return; }
    setComments((cs) => cs.map((x) => x.id === commentId
      ? { ...x, body: editDraft.trim(), edited_at: data?.edited_at ?? new Date().toISOString() }
      : x));
    setEditingId(null);
  }

  async function deleteComment(commentId: string) {
    if (!confirm(t('catches.confirm_delete_comment'))) return;
    const sb = getSupabase();
    const { error: delErr } = await sb.from('catch_comments').delete().eq('id', commentId);
    if (delErr) { setCommentError(delErr.message); return; }
    setComments((cs) => cs.filter((x) => x.id !== commentId));
    setC((cur) => cur ? { ...cur, comment_count: Math.max(0, cur.comment_count - 1) } : cur);
  }

  function bodyOrTombstone(row: Comment) {
    if (!row.deleted_at) return renderBodyWithMentions(row.body);
    if (isAdmin || row.user_id === userId) {
      return (
        <>
          <span className="block text-xs italic text-red-700 mb-2">
            {t('forum.removed_you_only')}
          </span>
          {renderBodyWithMentions(row.body)}
        </>
      );
    }
    return <span className="italic text-slate-600">{t('catches.comment_removed')}</span>;
  }

  if (loading) return <div className="min-h-screen pt-20 flex items-center justify-center text-slate-600">{t('catches.loading')}</div>;
  if (error || !c) {
    return (
      <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
        <div className="max-w-3xl mx-auto">
          <Link href="/catches" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('catches.back')}
          </Link>
          <div className="p-10 text-center rounded-2xl bg-white border border-slate-200">
            <Camera className="w-10 h-10 mx-auto mb-3 text-slate-600" />
            <p className="text-[#15313f]">{error ?? t('catches.not_found')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-3xl mx-auto">
        <Link href="/catches" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('catches.back')}
        </Link>

        <article className="rounded-2xl bg-white border border-slate-200 overflow-hidden mb-6" aria-label={t('profile.kind_catch')}>
          {(c.photo_urls?.length ? c.photo_urls : c.photo_url ? [c.photo_url] : []).length > 0 && (
            <div className="bg-slate-100 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={(c.photo_urls?.[0] ?? c.photo_url)!}
                alt={c.species}
                className="w-full h-72 object-cover"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.style.display = 'none';
                  const wrapper = target.parentElement;
                  if (wrapper) {
                    wrapper.classList.add('flex', 'items-center', 'justify-center', 'h-72', 'bg-white');
                    const fallback = document.createElement('div');
                    fallback.className = 'text-center text-slate-600';
                    fallback.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="mx-auto mb-2 opacity-30"><path d="M6.5 12h.01M12 12h.01M17.5 12h.01M3 12c0-4.97 4.03-9 9-9s9 4.03 9 9-4.03 9-9 9-9-4.03-9-9Z"/><path d="M9 15l2 2 4-4"/></svg><p class="text-sm">' + t('catches.photo_unavailable') + '</p>';
                    wrapper.appendChild(fallback);
                  }
                }}
              />
              {(c.photo_urls?.length ?? 0) > 1 && (
                <div className="grid grid-cols-4 gap-1 p-1">
                  {c.photo_urls!.slice(1).map((url, i) => (
                    <div key={url} className="aspect-square overflow-hidden rounded-lg bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`${c.species} ${i + 2}`}
                        className="w-full h-full object-cover"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="p-5">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <h1 className="text-xl font-serif tracking-tight text-[#15313f]">{c.species}</h1>
                {c.weight_kg && <p className="text-teal-800 text-sm font-medium">{c.weight_kg} kg</p>}
              </div>
              <span className="text-xs text-slate-600 shrink-0">
                {new Date(c.caught_at).toLocaleDateString(dateTag, { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            </div>
            {c.location_name && (
              <p className="text-sm text-slate-600 flex items-center gap-1 mb-1">
                <MapPin className="w-3.5 h-3.5" />
                {c.location_name}{c.emirate && `, ${c.emirate}`}
              </p>
            )}
            {c.bait && <p className="text-xs text-slate-600">{t('catches.bait', { bait: c.bait })}</p>}
            {c.notes && (
              <p className="text-sm text-slate-700 mt-3 whitespace-pre-wrap leading-relaxed">{c.notes}</p>
            )}
            {c.profiles && (
              <Link
                href={`/profile/${c.profiles.username}`}
                className="mt-4 pt-4 border-t border-slate-200 inline-flex items-center gap-2 text-xs text-slate-600 hover:text-teal-800 transition-colors"
              >
                <div className="w-6 h-6 rounded-full bg-teal-700 flex items-center justify-center text-white text-[10px] font-bold">
                  {c.profiles.display_name?.[0]?.toUpperCase()}
                </div>
                {t('forum.by', { name: c.profiles.display_name })}
              </Link>
            )}
            {c.is_public && (
              <ShareLinks
                className="mt-4 pt-4 border-t border-slate-200"
                text={t(c.location_name ? (c.profiles?.display_name ? 'catches.share_place_by' : 'catches.share_place') : (c.profiles?.display_name ? 'catches.share_by' : 'catches.share_plain'), { fish: `${c.species}${c.weight_kg ? `, ${c.weight_kg} kg` : ''}`, place: c.location_name ?? '', name: c.profiles?.display_name ?? '' })}
                url={`https://uaeangler.com/catches/${c.id}`}
              />
            )}
          </div>
        </article>

        {/* Comments */}
        <section aria-label={t('catches.comments')} className="space-y-4 mb-6">
          <h2 className="text-sm font-semibold text-[#15313f] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-teal-800" />
            {t(c.comment_count === 1 ? 'catches.comment_one' : 'catches.comments_n', { n: c.comment_count })}
          </h2>

          {comments.length === 0 ? (
            <p className="text-sm text-slate-600 italic">{t('catches.no_comments')}</p>
          ) : (
            comments.map((cm) => {
              const isAuthor = userId && cm.user_id === userId;
              const isEditing = editingId === cm.id;
              const isBlocked = blockedIds.has(cm.user_id) && !revealed.has(cm.id);
              return (
                <article
                  key={cm.id}
                  className="p-4 rounded-xl bg-white border border-slate-200"
                  aria-label={t('catches.comment_by', { name: cm.profiles?.display_name ?? t('forum.anonymous') })}
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <textarea
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        rows={3}
                        aria-label={t('catches.edit_comment')}
                        className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-3 py-2 text-[#15313f] outline-none text-sm resize-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button onClick={() => setEditingId(null)} disabled={saveBusy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#15313f] text-xs">
                          <X className="w-3 h-3" /> {t('community.cancel')}
                        </button>
                        <button onClick={() => saveEdit(cm.id)} disabled={saveBusy || !editDraft.trim()} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 text-white text-xs font-semibold">
                          <Check className="w-3 h-3" /> {t('community.save')}
                        </button>
                      </div>
                    </div>
                  ) : isBlocked ? (
                    <div className="flex items-center justify-between gap-3 text-xs italic text-slate-600 py-1">
                      <span>{t('catches.blocked_comment')}</span>
                      <button onClick={() => setRevealed((s) => new Set(s).add(cm.id))} className="text-teal-800 hover:underline not-italic">
                        {t('forum.show_anyway')}
                      </button>
                    </div>
                  ) : (
                    <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-wrap">
                      {bodyOrTombstone(cm)}
                    </p>
                  )}
                  <div className="flex items-center justify-between mt-3 text-xs text-slate-600">
                    <span>
                      <Link href={`/profile/${cm.profiles?.username}`} className="text-teal-800 hover:underline">
                        {cm.profiles?.display_name}
                      </Link>{' '}
                      · {new Date(cm.created_at).toLocaleDateString(dateTag, { day: 'numeric', month: 'short' })}
                      {cm.edited_at && (
                        <span className="italic ms-2" title={new Date(cm.edited_at).toLocaleString(dateTag)}>({t('msg.edited')})</span>
                      )}
                    </span>
                    <div className="flex items-center gap-3">
                      {isAuthor && !isEditing && !cm.deleted_at && (
                        <>
                          <button onClick={() => { setEditingId(cm.id); setEditDraft(cm.body); }} aria-label={t('catches.edit_comment')} className="text-slate-600 hover:text-teal-800 transition-colors">
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button onClick={() => deleteComment(cm.id)} aria-label={t('catches.delete_comment')} className="text-slate-600 hover:text-red-700 transition-colors">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      {userId && !isAuthor && !cm.deleted_at && (
                        <ReportButton
                          targetType="catch_comment"
                          targetId={cm.id}
                          className="text-slate-600 hover:text-red-700 transition-colors"
                        />
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Comment form */}
        <form onSubmit={submitComment} className="p-4 rounded-xl bg-white border border-slate-200">
          <h3 className="font-semibold text-[#15313f] mb-3 text-sm">{t('catches.leave_comment')}</h3>
          {commentError && (
            <div className="mb-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-xs">
              {commentError}
            </div>
          )}
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value.slice(0, 2000))}
            rows={3}
            maxLength={2000}
            placeholder={userId ? t('catches.comment_ph') : t('catches.signin_comment')}
            disabled={!userId}
            aria-label={t('catches.comment_body')}
            className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-3 py-2.5 text-[#15313f] placeholder-slate-500 outline-none text-sm resize-none disabled:opacity-50"
          />
          <div className="flex justify-end mt-3">
            {userId ? (
              <button type="submit" disabled={posting || !newComment.trim()} className="flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-semibold">
                <Send className="w-3.5 h-3.5 rtl:-scale-x-100" /> {posting ? t('forum.posting') : t('catches.post_comment')}
              </button>
            ) : (
              <Link href="/login" className="flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-4 py-2 rounded-lg text-sm font-semibold">
                {t('catches.signin_comment')}
              </Link>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
