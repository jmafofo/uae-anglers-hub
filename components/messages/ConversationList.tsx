'use client';
import { shortAgo } from '@/lib/i18n/time';
import { useT } from '@/components/I18nProvider';

import OnlineDot from '@/components/OnlineDot';
import { useState } from 'react';
import Link from 'next/link';
import {
  Search, MessageCircle, Users, Plus, Trash2, LogOut, Loader2,
} from 'lucide-react';
import type { ConversationView } from './types';

interface ConversationListProps {
  conversations: ConversationView[];
  activeId: string | null;
  userId: string;
  loading: boolean;
  onSelect: (id: string) => void;
  onDeleteOrLeave: (conv: ConversationView) => void;
  onNewGroup: () => void;
  deletingId: string | null;
}


export default function ConversationList({
  conversations,
  activeId,
  userId,
  loading,
  onSelect,
  onDeleteOrLeave,
  onNewGroup,
  deletingId,
}: ConversationListProps) {
  const { t, locale } = useT();
  const timeAgo = (iso: string) => shortAgo(iso, locale);
  const [search, setSearch] = useState('');
  const filtered = conversations.filter((c) =>
    c.display_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col w-full sm:w-72 shrink-0">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-serif tracking-tight text-[#15313f]">{t('msg.title')}</h1>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onNewGroup}
            aria-label={t('msg.new_group')}
            title={t('msg.start_group_chat')}
            className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800 hover:bg-teal-500/20 transition-colors"
          >
            <Users className="w-4 h-4" />
          </button>
          <Link
            href="/community"
            aria-label={t('msg.find_anglers')}
            title={t('msg.start_from_profile')}
            className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800 hover:bg-teal-500/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <div className="relative mb-4">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('msg.search_convos')}
          className="w-full bg-white border border-slate-200 rounded-xl ps-9 pe-4 py-2.5 text-sm text-[#15313f] placeholder:text-slate-600 focus:outline-none focus:border-teal-500/40"
        />
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto">
        {loading ? (
          <div className="py-12 text-center text-slate-600 text-sm">
            <Loader2 className="w-4 h-4 inline animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center">
            <MessageCircle className="w-10 h-10 mx-auto mb-3 text-slate-600" />
            <p className="text-sm text-slate-600">{t('msg.none')}</p>
            <p className="text-xs text-slate-600 mt-1">{t('msg.none_hint')}</p>
          </div>
        ) : (
          filtered.map((conv) => {
            const unread = conv.last_message_at > conv.my_last_read_at;
            const canDelete = conv.type === 'group' && (conv.created_by === userId || conv.my_role === 'admin');
            return (
              <div
                key={conv.id}
                className={`group relative flex items-center gap-3 p-3 rounded-xl transition-all ${
                  activeId === conv.id
                    ? 'bg-teal-500/10 border border-teal-500/20'
                    : 'hover:bg-slate-100 border border-transparent'
                }`}
              >
                <button
                  onClick={() => onSelect(conv.id)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                      conv.type === 'group' ? 'bg-teal-500/20 text-teal-800' : 'bg-teal-500/20 text-teal-800'
                    }`}
                  >
                    {conv.type === 'group' ? <Users className="w-4 h-4" /> : conv.display_name[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-[#15313f] truncate">{conv.display_name}</p>
                      <OnlineDot userId={conv.other_user_id} className="ms-2" />
                      <span className="text-xs text-slate-600 shrink-0 ms-2">{timeAgo(conv.last_message_at)}</span>
                    </div>
                  </div>
                  {unread && <span className="w-2 h-2 rounded-full bg-[#23675e] shrink-0" />}
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onDeleteOrLeave(conv); }}
                  disabled={deletingId === conv.id}
                  aria-label={canDelete ? t('msg.delete_group') : t('msg.leave_convo')}
                  title={canDelete ? t('msg.delete_group') : t('msg.leave_convo')}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-md flex items-center justify-center text-slate-600 hover:text-red-700 hover:bg-red-500/10 transition-all shrink-0"
                >
                  {deletingId === conv.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : canDelete ? <Trash2 className="w-3.5 h-3.5" /> : <LogOut className="w-3.5 h-3.5" />}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
