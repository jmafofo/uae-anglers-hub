'use client';
import { useT } from '@/components/I18nProvider';
import { getAuthHeaders } from '@/lib/supabase';

import { useEffect, useRef, useState } from 'react';
import { X, Loader2 } from 'lucide-react';

export interface SearchedUser {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  connection?: 'connected' | 'requested' | 'asked' | 'none';
}

interface MemberSearchInputProps {
  selected: SearchedUser[];
  onChange: (users: SearchedUser[]) => void;
  excludeIds?: string[];
  placeholder?: string;
  label?: string;
}

export default function MemberSearchInput({
  selected,
  onChange,
  excludeIds = [],
  placeholder,
  label,
}: MemberSearchInputProps) {
  const { t } = useT();
  placeholder ??= t('msg.search_name');
  label ??= t('msg.members');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchedUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setSuggestions([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}&limit=8`, { headers: await getAuthHeaders() });
      setSearching(false);
      if (res.ok) {
        const json = await res.json();
        const users: SearchedUser[] = json.users ?? [];
        const exclude = new Set([...excludeIds, ...selected.map((m) => m.id)]);
        // Only anglers who have accepted a connection can be added to a group.
        setSuggestions(users.filter((u) => !exclude.has(u.id) && u.connection === 'connected'));
        setOpen(true);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, selected, excludeIds]);

  function addUser(u: SearchedUser) {
    onChange([...selected, u]);
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  }

  function removeUser(id: string) {
    onChange(selected.filter((u) => u.id !== id));
  }

  return (
    <div>
      {label && <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>}

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selected.map((m) => (
            <span
              key={m.id}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-teal-500/10 border border-teal-500/20 text-teal-800 text-xs"
            >
              {m.display_name ?? m.username}
              <button
                type="button"
                onClick={() => removeUser(m.id)}
                className="hover:text-[#15313f]"
                aria-label={t('msg.remove_member', { name: m.display_name ?? m.username })}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => { if (suggestions.length) setOpen(true); }}
          placeholder={placeholder}
          className="w-full bg-white border border-slate-200 focus:border-teal-700 rounded-lg px-3 py-2 text-[#15313f] placeholder-slate-500 outline-none text-sm"
        />
        {searching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600 animate-spin" />
        )}

        {open && suggestions.length > 0 && (
          <div className="absolute z-10 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
            {suggestions.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => addUser(u)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-teal-500/10 flex items-center justify-center text-[10px] font-bold text-teal-800 shrink-0">
                  {(u.display_name ?? u.username)[0]?.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-[#15313f] truncate">{u.display_name ?? u.username}</p>
                  <p className="text-[10px] text-slate-600">@{u.username}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {open && query.trim().length >= 2 && !searching && suggestions.length === 0 && (
          <div className="absolute z-10 start-0 end-0 mt-1 rounded-lg border border-slate-200 bg-white shadow-xl px-3 py-2 text-xs text-slate-600">
            {t('msg.no_anglers')}
          </div>
        )}
      </div>

      {open && (
        <button
          type="button"
          className="fixed inset-0 z-0"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}
    </div>
  );
}
