'use client';
import { intlLocale } from '@/lib/i18n/config';
import { useT } from '@/components/I18nProvider';

import { useState } from 'react';
import { Check, X, Pencil, Trash2, MoreVertical, Loader2 } from 'lucide-react';
import type { MessageRow } from './types';

interface MessageBubbleProps {
  message: MessageRow;
  isMine: boolean;
  senderName: string;
  isGroup: boolean;
  onEdit: (id: string, body: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function MessageBubble({
  message,
  isMine,
  senderName,
  isGroup,
  onEdit,
  onDelete,
}: MessageBubbleProps) {
  const { t, locale } = useT();
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const isFlagged = message.moderation_status === 'flagged' || message.moderation_status === 'removed';
  const showActions = isMine && !message.deleted_at && !isFlagged && !isEditing && (message.kind ?? 'text') === 'text';

  async function startEdit() {
    setIsEditing(true);
    setEditDraft(message.body);
    setMenuOpen(false);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editDraft.trim()) return;
    setEditSaving(true);
    try {
      await onEdit(message.id, editDraft.trim());
      setIsEditing(false);
      setEditDraft('');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete() {
    setMenuOpen(false);
    await onDelete(message.id);
  }

  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div className="relative group/message max-w-[75%]">
        <div
          className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
            isMine
              ? 'bg-[#23675e] text-white rounded-br-sm'
              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
          }`}
        >
          {isGroup && !isMine && (
            <p className="text-[10px] font-semibold text-teal-300 mb-0.5">{senderName}</p>
          )}

          {isEditing ? (
            <form onSubmit={saveEdit} className="flex items-center gap-2">
              <input
                type="text"
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value.slice(0, 4000))}
                maxLength={4000}
                autoFocus
                className="bg-slate-100 border border-slate-300 rounded-lg px-2 py-1 text-sm text-[#15313f] placeholder:text-slate-600 focus:outline-none focus:border-slate-300 min-w-0"
              />
              <button
                type="submit"
                disabled={editSaving || !editDraft.trim()}
                className="w-7 h-7 rounded-md bg-slate-100 hover:bg-white/30 flex items-center justify-center text-[#15313f]"
              >
                {editSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => { setIsEditing(false); setEditDraft(''); }}
                className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : message.deleted_at ? (
            <span className="italic opacity-60">{t('msg.deleted')}</span>
          ) : isFlagged ? (
            <span className="italic opacity-60">{t('msg.removed')}</span>
          ) : message.photo_url ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived private link */}
              <a href={message.photo_url} target="_blank" rel="noopener noreferrer"><img src={message.photo_url} alt="" className="mb-1 max-h-72 rounded-lg" /></a>
              {message.body !== '📷 Photo' && message.body}
            </>
          ) : (
            message.body
          )}

          <p className={`text-[10px] mt-1 ${isMine ? 'text-white/90' : 'text-slate-600'}`}>
            {new Date(message.created_at).toLocaleTimeString(locale === 'en' ? 'en-AE' : intlLocale(locale), { hour: 'numeric', minute: '2-digit' })}
            {message.edited_at && !message.deleted_at && !isFlagged && ` · ${t('msg.edited')}`}
          </p>
        </div>

        {/* Message actions */}
        {showActions && (
          <div className="absolute -top-2 end-0 opacity-0 group-hover/message:opacity-100 focus-within:opacity-100 transition-opacity">
            <div className="relative">
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#15313f]"
              >
                <MoreVertical className="w-3 h-3" />
              </button>
              {menuOpen && (
                <>
                  <div className="absolute end-0 mt-1 min-w-24 rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden z-10">
                    <button
                      onClick={startEdit}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-[#15313f]"
                    >
                      <Pencil className="w-3 h-3" /> {t('community.edit')}
                    </button>
                    <button
                      onClick={handleDelete}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs text-red-700 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3 h-3" /> {t('community.delete')}
                    </button>
                  </div>
                  <button
                    className="fixed inset-0 z-0"
                    aria-hidden="true"
                    onClick={() => setMenuOpen(false)}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
