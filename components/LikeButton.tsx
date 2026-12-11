'use client';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { getAuthHeaders } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

export default function LikeButton({ endpoint, next, title, likes, liked, onChange }: { endpoint: string; next: string; title: string; likes: number; liked: boolean; onChange: (likes: number, liked: boolean) => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function toggle() {
    setBusy(true); setError('');
    try {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) { location.href = `/login?next=${next}`; return; }
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ liked: !liked }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      onChange(d.likes, !liked);
    } catch (e) { setError(e instanceof Error ? e.message : t('videos.try_again')); } finally { setBusy(false); }
  }
  return <span className="inline-flex flex-col items-end"><button type="button" onClick={toggle} disabled={busy} aria-pressed={liked} aria-label={t(`videos.${liked ? 'unlike' : 'like'}_aria${likes === 1 ? '_one' : ''}`, { title, count: likes })} className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium disabled:opacity-60 ${liked ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-300 bg-white text-slate-800 hover:border-red-300'}`}><Heart size={17} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />{likes}</button>{error && <span role="alert" className="mt-1 max-w-44 text-end text-xs text-red-700">{error}</span>}</span>;
}
