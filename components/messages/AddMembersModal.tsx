'use client';
import { useT } from '@/components/I18nProvider';

import { useState } from 'react';
import { X, Users, Loader2, AlertCircle } from 'lucide-react';
import MemberSearchInput, { type SearchedUser } from './MemberSearchInput';
import { getAuthHeaders } from '@/lib/supabase';

interface AddMembersModalProps {
  conversationId: string;
  existingMemberIds: string[];
  onClose: () => void;
  onAdded: () => void;
}

export default function AddMembersModal({
  conversationId,
  existingMemberIds,
  onClose,
  onAdded,
}: AddMembersModalProps) {
  const { t } = useT();
  const [selected, setSelected] = useState<SearchedUser[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selected.length === 0) return;
    setError(null);
    setAdding(true);

    const headers = { 'Content-Type': 'application/json', ...(await getAuthHeaders()) };
    const res = await fetch(`/api/conversations/${conversationId}/members`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ member_ids: selected.map((u) => u.id) }),
    });

    const body = await res.json().catch(() => ({}));
    setAdding(false);

    if (!res.ok) {
      setError(body.error || t('msg.add_failed'));
      return;
    }

    onAdded();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[#15313f] font-bold text-base">{t('msg.add_members')}</h2>
          <button onClick={onClose} aria-label={t('community.close')} className="text-slate-600 hover:text-[#15313f] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
            </div>
          )}

          <MemberSearchInput
            selected={selected}
            onChange={setSelected}
            excludeIds={existingMemberIds}
            placeholder={t('msg.search_add')}
            label={t('msg.add_members')}
          />

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#15313f] text-sm"
            >
              {t('community.cancel')}
            </button>
            <button
              type="submit"
              disabled={adding || selected.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-teal-800 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Users className="w-3.5 h-3.5" />}
              {t('msg.add')} {selected.length > 0 ? `(${selected.length})` : ''}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
