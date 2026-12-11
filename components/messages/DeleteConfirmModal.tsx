'use client';
import { useT } from '@/components/I18nProvider';

import { Trash2, LogOut, Loader2 } from 'lucide-react';
import type { ConversationView } from './types';

interface DeleteConfirmModalProps {
  conversation: ConversationView;
  userId: string;
  deletingId: string | null;
  onCancel: () => void;
  onConfirm: (conv: ConversationView) => void;
}

export default function DeleteConfirmModal({
  conversation,
  userId,
  deletingId,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  const { t } = useT();
  const isAdmin = conversation.type === 'group' && (conversation.created_by === userId || conversation.my_role === 'admin');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-[#15313f] font-bold text-base mb-2">
          {isAdmin ? t('msg.delete_group_q') : t('msg.leave_q')}
        </h2>
        <p className="text-slate-600 text-sm mb-5">
          {isAdmin
            ? t('msg.delete_group_text', { name: conversation.display_name })
            : t('msg.leave_text', { name: conversation.display_name })}
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#15313f] text-sm"
          >
            {t('community.cancel')}
          </button>
          <button
            onClick={() => onConfirm(conversation)}
            disabled={deletingId === conversation.id}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 disabled:bg-red-800 text-white text-sm font-semibold transition-colors"
          >
            {deletingId === conversation.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isAdmin ? <Trash2 className="w-3.5 h-3.5" /> : <LogOut className="w-3.5 h-3.5" />}
            {isAdmin ? t('community.delete') : t('msg.leave')}
          </button>
        </div>
      </div>
    </div>
  );
}
