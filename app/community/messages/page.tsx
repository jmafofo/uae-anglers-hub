'use client';
import { useT } from '@/components/I18nProvider';

import { useCallback, useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  MessageCircle, ArrowLeft, ChevronRight, Loader2,
} from 'lucide-react';
import OnlineNow from '@/components/OnlineNow';
import { getSupabase, getAuthHeaders } from '@/lib/supabase';
import type { ConversationView, MessageRow, MemberProfile } from '@/components/messages/types';
import ConversationList from '@/components/messages/ConversationList';
import ChatPanel from '@/components/messages/ChatPanel';
import GroupCreationModal from '@/components/messages/GroupCreationModal';
import DeleteConfirmModal from '@/components/messages/DeleteConfirmModal';
import { IncomingRequests, ConnectCard } from '@/components/messages/ConnectionPanel';

export default function MessagesPageWrapper() {
  return (
    <Suspense fallback={
      <div className="min-h-screen pt-14 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    }>
      <MessagesPage />
    </Suspense>
  );
}

function MessagesPage() {
  const { t, dir } = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialConv = searchParams.get('c');

  const [userId, setUserId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConv);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [memberMap, setMemberMap] = useState<Map<string, MemberProfile>>(new Map());
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadedConversationId, setLoadedConversationId] = useState<string | null>(null);

  /* ── Delete / leave ─────────────────────────────────────── */
  const [confirmDelete, setConfirmDelete] = useState<ConversationView | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  /* ── Group creation ─────────────────────────────────────── */
  const [startError, setStartError] = useState<string | null>(null);
  const [showGroupModal, setShowGroupModal] = useState(false);
  // Someone you opened a chat with but are not connected to yet.
  const [connectTo, setConnectTo] = useState<{ username: string; name: string } | null>(null);
  const [retryDm, setRetryDm] = useState(0);

  const selectConversation = useCallback((id: string | null) => {
    setStartError(null);
    setActiveId(id);
    router.replace(id ? `/community/messages?c=${encodeURIComponent(id)}` : '/community/messages');
  }, [router]);

  /* ── Load conversations ─────────────────────────────────── */
  const loadConversations = useCallback(async () => {
    setLoadingConvs(true);
    const res = await fetch('/api/conversations/list', { headers: await getAuthHeaders() });
    if (!res.ok) {
      console.error('[messages] list fetch failed', res.status);
      setLoadingConvs(false);
      return;
    }
    const json = await res.json();
    const views: ConversationView[] = (json.conversations ?? []).sort(
      (a: ConversationView, b: ConversationView) => b.last_message_at.localeCompare(a.last_message_at)
    );
    setConversations(views);
    if (json.profiles) {
      setMemberMap(new Map(Object.entries(json.profiles)));
    }
    setLoadingConvs(false);
  }, []);

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      const { data: { user } } = await sb.auth.getUser();
      setUserId(user?.id ?? null);
      setAuthChecked(true);
      if (user) await loadConversations();
    })();
  }, [loadConversations]);

  /* ── Join a group from an invite link: ?join=<code> ─────── */
  useEffect(() => {
    const code = searchParams.get('join');
    if (!code || !userId) return;
    (async () => {
      const res = await fetch('/api/conversations/join', { method: 'POST', headers: { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setStartError(res.status === 404 ? t('msg.invite_invalid') : res.status === 409 ? t('msg.group_full') : t('msg.open_failed')); return; }
      await loadConversations();
      selectConversation(json.id);
    })();
  }, [searchParams, userId, loadConversations, selectConversation]);

  /* ── Auto-create DM from ?to=<username> ─────────────────── */
  useEffect(() => {
    const to = searchParams.get('to');
    if (!to || !userId) return;
    (async () => {
      const sb = getSupabase();
      const { data: target } = await sb
        .from('profiles').select('id, username, display_name').eq('username', to.replace(/^@/, '').toLowerCase()).maybeSingle();
      if (!target) { setStartError(t('msg.member_not_found')); return; }
      const { data: convId, error } = await sb.rpc('get_or_create_dm', { p_other_user_id: target.id });
      if (error) {
        if (/does not accept/.test(error.message)) setConnectTo({ username: target.username, name: target.display_name || `@${target.username}` });
        else setStartError(t('msg.open_failed'));
        return;
      }
      setConnectTo(null);
      setStartError(null);
      selectConversation(convId as string);
      await loadConversations();
    })();
  }, [searchParams, userId, loadConversations, selectConversation, retryDm]);

  /* ── Active conversation: messages + realtime ───────────── */
  useEffect(() => {
    if (!activeId || !userId) return;
    let cancelled = false;
    const sb = getSupabase();

    (async () => {
      const res = await fetch(`/api/conversations/${activeId}/messages`, {
        headers: await getAuthHeaders(),
      });
      if (cancelled) return;
      if (!res.ok) {
        console.error('[messages] load failed', res.status);
        setMessages([]);
      } else {
        const json = await res.json();
        const loaded = (json.messages ?? []) as MessageRow[];
        setMessages((current) => {
          const realtimeForThisConversation = current.filter((message) => message.conversation_id === activeId);
          const byId = new Map([...loaded, ...realtimeForThisConversation].map((message) => [message.id, message]));
          return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
        });
        // Bump last_read_at
        await sb.from('conversation_members')
          .update({ last_read_at: new Date().toISOString() })
          .eq('conversation_id', activeId).eq('user_id', userId);
        setConversations((cs) => cs.map((c) => c.id === activeId ? { ...c, my_last_read_at: new Date().toISOString() } : c));
      }
      setLoadedConversationId(activeId);
    })();

    // Realtime
    const channel = sb
      .channel(`messages:${activeId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeId}` },
        (payload) => {
          const m = payload.new as MessageRow;
          setMessages((cur) => cur.some((x) => x.id === m.id) ? cur : [...cur, m]);
          const readAt = new Date().toISOString();
          setConversations((current) => current
            .map((conversation) => conversation.id === activeId
              ? { ...conversation, last_message_at: m.created_at, my_last_read_at: readAt }
              : conversation)
            .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at)));
          void sb.from('conversation_members')
            .update({ last_read_at: readAt })
            .eq('conversation_id', activeId)
            .eq('user_id', userId);
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeId}` },
        (payload) => {
          const updated = payload.new as MessageRow;
          setMessages((current) => current.map((message) => message.id === updated.id ? updated : message));
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      sb.removeChannel(channel);
    };
  }, [activeId, userId]);

  /* ── Message actions ────────────────────────────────────── */
  async function sendMessage(body: string) {
    if (!activeId || !userId) throw new Error('Not active');
    const res = await fetch(`/api/conversations/${activeId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.error || t('msg.send_failed'));
    }
    const json = await res.json();
    const msg = json.message as MessageRow;
    if (msg) {
      setMessages((cur) => cur.some((x) => x.id === msg.id) ? cur : [...cur, msg]);
      setConversations((current) => current
        .map((conversation) => conversation.id === activeId
          ? { ...conversation, last_message_at: msg.created_at, my_last_read_at: msg.created_at }
          : conversation)
        .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at)));
    }
  }

  async function editMessage(id: string, body: string) {
    if (!activeId) throw new Error('Not active');
    const res = await fetch(`/api/conversations/${activeId}/messages/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.error || t('msg.edit_failed'));
    }
    const json = await res.json();
    const updated = json.message as MessageRow;
    setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  }

  async function deleteMessage(id: string) {
    if (!activeId) return;
    const res = await fetch(`/api/conversations/${activeId}/messages/${id}`, {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (res.ok) {
      setMessages((prev) => prev.map((x) => (x.id === id ? { ...x, deleted_at: new Date().toISOString() } : x)));
    } else {
      const json = await res.json().catch(() => ({}));
      alert(json.error || t('msg.delete_msg_failed'));
    }
  }

  /* ── Delete / leave conversation ────────────────────────── */
  async function handleDeleteOrLeave(conv: ConversationView) {
    setDeletingId(conv.id);
    const res = await fetch(`/api/conversations/${conv.id}`, {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    setDeletingId(null);
    setConfirmDelete(null);
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== conv.id));
      if (activeId === conv.id) selectConversation(null);
    } else {
      const body = await res.json().catch(() => ({}));
      alert(body.error || t('msg.delete_convo_failed'));
    }
  }

  /* ── Group creation ─────────────────────────────────────── */
  async function handleGroupCreated(convId: string) {
    setShowGroupModal(false);
    selectConversation(convId);
    if (userId) await loadConversations();
  }

  /* ── Render ─────────────────────────────────────────────── */
  if (!authChecked) return (
    <div className="min-h-screen pt-14 flex items-center justify-center text-slate-600">
      <Loader2 className="w-5 h-5 animate-spin" />
    </div>
  );

  if (!userId) {
    return (
      <div dir={dir} className="min-h-screen pt-14 flex items-center justify-center px-4">
        <div className="max-w-md text-center bg-white border border-slate-200 rounded-2xl p-8">
          <MessageCircle className="w-10 h-10 text-teal-800 mx-auto mb-3" />
          <h1 className="text-[#15313f] font-serif tracking-tight text-lg mb-2">{t('msg.signin_title')}</h1>
          <p className="text-slate-600 text-sm mb-5">{t('msg.signin_text')}</p>
          <Link href={`/login?next=${encodeURIComponent(`/community/messages${searchParams.get('to') ? `?to=${searchParams.get('to')}` : searchParams.get('join') ? `?join=${searchParams.get('join')}` : ''}`)}`} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold">
            {t('nav.sign_in')}
          </Link>
        </div>
      </div>
    );
  }

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div dir={dir} className="min-h-screen pt-14 flex flex-col">
      {/* Sub-nav breadcrumb */}
      <div className="border-b border-slate-200 bg-white backdrop-blur-md px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <Link href="/community" className="flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm transition-colors">
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {t('community.title')}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600 rtl:rotate-180" />
          <span className="text-sm text-[#15313f] font-semibold">{t('msg.title')}</span>
        </div>
      </div>

      <IncomingRequests onAccepted={() => void loadConversations()} />
      {connectTo && <ConnectCard username={connectTo.username} name={connectTo.name} onConnected={() => { setConnectTo(null); setRetryDm(n => n + 1); }} />}
      {startError && <p role="alert" className="mx-auto mt-4 w-full max-w-5xl px-4"><span className="block rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{startError}</span></p>}
      <div className="flex flex-1 max-w-5xl mx-auto w-full px-4 py-6 gap-5">
        {/* Conversation list */}
        <div className={`${activeId ? 'hidden sm:flex' : 'flex'} w-full flex-col sm:w-auto`}>
          <ConversationList
            conversations={conversations}
            activeId={activeId}
            userId={userId}
            loading={loadingConvs}
            onSelect={(id) => selectConversation(id)}
            onDeleteOrLeave={setConfirmDelete}
            onNewGroup={() => setShowGroupModal(true)}
            deletingId={deletingId}
          />
          <OnlineNow className="mt-6 sm:w-72" />
        </div>

        {/* Chat panel */}
        {activeConv ? (
          <ChatPanel
            conversation={activeConv}
            messages={messages}
            memberMap={memberMap}
            userId={userId}
            loadingMessages={loadedConversationId !== activeId}
            activeId={activeId}
            onBack={() => selectConversation(null)}
            onDeleteOrLeave={setConfirmDelete}
            onSend={sendMessage}
            onEditMessage={editMessage}
            onDeleteMessage={deleteMessage}
            deletingId={deletingId}
          />
        ) : (
          <div className="hidden sm:flex flex-1 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white text-center py-20 px-4">
            <div className="w-14 h-14 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center mb-5">
              <MessageCircle className="w-7 h-7 text-teal-800" />
            </div>
            <p className="text-[#15313f] font-bold text-lg mb-2">{t('msg.select')}</p>
            <p className="text-slate-600 text-sm max-w-xs">
              {t('msg.select_hint')}
            </p>
          </div>
        )}
      </div>

      {/* Delete / Leave Confirmation */}
      {confirmDelete && (
        <DeleteConfirmModal
          conversation={confirmDelete}
          userId={userId}
          deletingId={deletingId}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={handleDeleteOrLeave}
        />
      )}

      {/* New Group Modal */}
      {showGroupModal && (
        <GroupCreationModal
          onClose={() => setShowGroupModal(false)}
          onCreated={handleGroupCreated}
          userId={userId}
        />
      )}
    </div>
  );
}
