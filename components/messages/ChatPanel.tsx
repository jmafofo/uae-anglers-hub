'use client';
import { useT } from '@/components/I18nProvider';

import OnlineDot from '@/components/OnlineDot';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, Users, Trash2, LogOut, Send, Loader2,
} from 'lucide-react';
import type { ConversationView, MessageRow, MemberProfile } from './types';
import MessageBubble from './MessageBubble';
import AddMembersModal from './AddMembersModal';
import { getAuthHeaders } from '@/lib/supabase';

interface ChatPanelProps {
  conversation: ConversationView;
  messages: MessageRow[];
  memberMap: Map<string, MemberProfile>;
  userId: string;
  loadingMessages: boolean;
  activeId: string | null;
  onBack: () => void;
  onDeleteOrLeave: (conv: ConversationView) => void;
  onSend: (body: string) => Promise<void>;
  onEditMessage: (id: string, body: string) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
  deletingId: string | null;
}

export default function ChatPanel({
  conversation,
  messages,
  memberMap,
  userId,
  loadingMessages,
  activeId,
  onBack,
  onDeleteOrLeave,
  onSend,
  onEditMessage,
  onDeleteMessage,
  deletingId,
}: ChatPanelProps) {
  const { t } = useT();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [groupMembers, setGroupMembers] = useState<Array<{ user_id: string; role: string }>>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isAdmin = conversation.type === 'group' && conversation.my_role === 'admin';
  const isGroup = conversation.type === 'group';

  // Fetch group members for add-members modal
  useEffect(() => {
    if (!isGroup || !activeId) return;
    (async () => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/conversations/${activeId}/members`, { headers });
      if (res.ok) {
        const data = await res.json();
        setGroupMembers((data.members ?? []).map((m: { user_id: string; role: string }) => ({ user_id: m.user_id, role: m.role })));
      }
    })();
  }, [isGroup, activeId]);

  // Auto-scroll to bottom
  useEffect(() => {
    // Scroll the message list only; scrollIntoView would also move the whole page.
    const list = bottomRef.current?.parentElement;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setSendError(null);
    if (!draft.trim()) return;
    const trimmed = draft.trim();
    setDraft('');
    setSending(true);
    try {
      await onSend(trimmed);
    } catch (err: unknown) {
      setSendError(err instanceof Error ? err.message : t('msg.send_failed'));
      setDraft(trimmed);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 min-w-0 self-start h-[calc(100dvh-10rem)] min-h-96 rounded-2xl border border-slate-200 bg-white overflow-hidden sm:sticky sm:top-20">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-200">
        <button onClick={onBack} className="sm:hidden text-slate-600 hover:text-[#15313f] me-1" aria-label={t('msg.back')}>
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
        </button>
        <div
          className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
            isGroup ? 'bg-teal-500/20 text-teal-800' : 'bg-teal-500/20 text-teal-800'
          }`}
        >
          {isGroup ? <Users className="w-4 h-4" /> : conversation.display_name[0]?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-[#15313f] truncate">{conversation.display_name}</p>
          <p className="text-xs text-slate-600">
            {isGroup
              ? (groupMembers.length > 0 ? t('msg.group_chat_n', { n: groupMembers.length }) : t('msg.group_chat'))
              : t('msg.direct')}
            <OnlineDot userId={conversation.other_user_id} label className="ms-2" />
          </p>
        </div>

        {/* Add members button for group admins */}
        {isAdmin && (
          <button
            onClick={() => setShowAddMembers(true)}
            className="px-2.5 py-1 rounded-lg bg-teal-500/10 border border-teal-500/20 text-teal-800 hover:bg-teal-500/20 text-xs font-semibold transition-colors"
          >
            + {t('msg.add')}
          </button>
        )}

        <button
          onClick={() => onDeleteOrLeave(conversation)}
          disabled={deletingId === conversation.id}
          aria-label={isAdmin ? t('msg.delete_group') : t('msg.leave_convo')}
          title={isAdmin ? t('msg.delete_group') : t('msg.leave_convo')}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:text-red-700 hover:bg-red-500/10 transition-colors shrink-0"
        >
          {deletingId === conversation.id ? <Loader2 className="w-4 h-4 animate-spin" /> : isAdmin ? <Trash2 className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
        </button>
      </div>

      {/* Messages */}
      <div
        className="flex-1 overflow-y-auto px-4 py-4 space-y-2"
        role="log"
        aria-live="polite"
        aria-label={t('msg.title')}
      >
        {loadingMessages ? (
          <div className="py-8 text-center text-slate-600 text-sm">
            <Loader2 className="w-4 h-4 inline animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="py-8 text-center text-slate-600 text-sm italic">{t('msg.empty')}</div>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === userId;
            const senderName = memberMap.get(m.sender_id)?.display_name
              ?? memberMap.get(m.sender_id)?.username
              ?? 'angler';
            return (
              <MessageBubble
                key={m.id}
                message={m}
                isMine={mine}
                senderName={senderName}
                isGroup={isGroup}
                onEdit={onEditMessage}
                onDelete={onDeleteMessage}
              />
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="px-4 py-3 border-t border-slate-200">
        {sendError && (
          <div className="mb-2 p-2 rounded-md bg-red-500/10 border border-red-500/30 text-red-700 text-[11px]">
            {sendError}
          </div>
        )}
        <div className="flex items-center gap-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 4000))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={t('msg.type')}
            maxLength={4000}
            rows={1}
            aria-label={t('msg.body')}
            className="flex-1 min-h-10 max-h-32 resize-y bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-[#15313f] placeholder:text-slate-600 focus:outline-none focus:border-teal-500/40"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label={t('msg.send')}
            className="w-10 h-10 rounded-xl bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center text-white transition-colors"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 rtl:-scale-x-100" />}
          </button>
        </div>
      </form>

      {/* Add members modal */}
      {showAddMembers && (
        <AddMembersModal
          conversationId={conversation.id}
          existingMemberIds={groupMembers.map((m) => m.user_id)}
          onClose={() => setShowAddMembers(false)}
          onAdded={() => {
            // Refresh members list
            (async () => {
              const headers = await getAuthHeaders();
              const res = await fetch(`/api/conversations/${conversation.id}/members`, { headers });
              if (res.ok) {
                const data = await res.json();
                setGroupMembers((data.members ?? []).map((m: { user_id: string; role: string }) => ({ user_id: m.user_id, role: m.role })));
              }
            })();
          }}
        />
      )}
    </div>
  );
}
