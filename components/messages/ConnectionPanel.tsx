'use client';
/**
 * Connect before you chat: incoming requests to accept or decline, and a
 * card for sending a request to someone you are not yet connected with.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { UserPlus, Check, X, Loader2 } from 'lucide-react';
import { useT } from '@/components/I18nProvider';
import { getAuthHeaders } from '@/lib/supabase';

type Person = { id: string; username: string | null; display_name: string | null; avatar_url: string | null };
type Request = { id: string; user: Person; note: string | null; created_at: string };
const nameOf = (p: Person) => p.display_name || (p.username ? `@${p.username}` : 'Angler');

async function api(path: string, body?: unknown) {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { ...(await getAuthHeaders()), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

/** Requests waiting for my answer. Calls onAccepted so the chat list can refresh. */
export function IncomingRequests({ onAccepted }: { onAccepted?: () => void }) {
  const { t } = useT();
  const [items, setItems] = useState<Request[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await api('/api/connections');
    if (r.ok) setItems(r.json.incoming ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (!items.length) return null;

  async function answer(id: string, action: 'accept' | 'decline') {
    setBusy(id);
    const r = await api(`/api/connections/${id}`, { action });
    setBusy(null);
    if (r.ok) { setItems(xs => xs.filter(x => x.id !== id)); if (action === 'accept') onAccepted?.(); }
  }

  return (
    <section aria-labelledby="conn-requests" className="mx-auto mt-4 w-full max-w-5xl px-4">
      <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4">
        <h2 id="conn-requests" className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#15313f]"><UserPlus className="h-4 w-4" aria-hidden="true" />{t('conn.requests')} ({items.length})</h2>
        <ul className="space-y-2">
          {items.map(r => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#15313f]">
                  {r.user.username ? <Link href={`/profile/${r.user.username}`} className="hover:underline">{nameOf(r.user)}</Link> : nameOf(r.user)}
                </p>
                <p className="text-xs text-slate-600">{r.note || t('conn.wants')}</p>
              </div>
              <button disabled={busy === r.id} onClick={() => answer(r.id, 'accept')} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#23675e] px-4 text-sm font-semibold text-white hover:bg-[#174e47] disabled:opacity-60">
                {busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}{t('conn.accept')}
              </button>
              <button disabled={busy === r.id} onClick={() => answer(r.id, 'decline')} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                <X className="h-4 w-4" aria-hidden="true" />{t('conn.decline')}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-600">{t('conn.decline_private')}</p>
      </div>
    </section>
  );
}

/** Shown when you open a chat with someone you are not connected with. */
export function ConnectCard({ username, name, onConnected }: { username: string; name: string; onConnected: () => void }) {
  const { t } = useT();
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'pending' | 'error'>('idle');
  const [error, setError] = useState('');

  async function send() {
    setState('busy');
    const r = await api('/api/connections', { username, note: note.trim() || undefined });
    if (r.ok && r.json.status === 'accepted') { onConnected(); return; }
    if (r.ok) { setState('pending'); return; }
    setError(r.status === 403 ? t('conn.not_accepting') : r.status === 429 ? t('conn.limit') : t('conn.failed'));
    setState('error');
  }

  return (
    <section className="mx-auto mt-4 w-full max-w-5xl px-4" aria-live="polite">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 flex items-center gap-2 font-serif text-lg text-[#15313f]"><UserPlus className="h-5 w-5 text-teal-800" aria-hidden="true" />{t('conn.connect_with', { name })}</h2>
        {state === 'pending' ? (
          <p className="text-sm text-slate-700">{t('conn.sent', { name })}</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-600">{t('conn.why')}</p>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="conn-note">{t('conn.note_label')}</label>
            <input id="conn-note" value={note} onChange={e => setNote(e.target.value)} maxLength={200} placeholder={t('conn.note_ph')} className="mb-3 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <button onClick={send} disabled={state === 'busy'} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#23675e] px-5 text-sm font-semibold text-white hover:bg-[#174e47] disabled:opacity-60">
              {state === 'busy' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}{t('conn.send')}
            </button>
            {state === 'error' && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
          </>
        )}
      </div>
    </section>
  );
}
