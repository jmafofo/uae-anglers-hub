'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, Loader2, Languages, Trash2, Save, ImagePlus, ExternalLink } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Status = 'native' | 'introduced' | 'invasive';
type Row = {
  id: string; slug: string; name: string; scientific_name: string; family: string | null; status: Status;
  description: string | null; photo_url: string | null; first_seen_at: string; translations: Record<string, unknown> | null;
};
type Gate = 'loading' | 'signed-out' | 'not-admin' | 'admin';

const STATUS_LABEL: Record<Status, string> = { native: 'Native, new to the guide', introduced: 'Introduced by people', invasive: 'Invasive' };

/** Species confirmed from anglers' reports: correct them, translate them again, change the photo, or remove them. */
export default function AdminSpeciesPage() {
  const [gate, setGate] = useState<Gate>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (t: string) => {
    setError(null);
    const res = await fetch('/api/admin/discovered-species', { headers: { Authorization: `Bearer ${t}` } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setError(body.error ?? 'Failed to load'); return; }
    setRows(body.species ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setGate('signed-out'); return; }
      setToken(session.access_token);
      const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', session.user.id).single();
      if (!profile?.is_admin) { setGate('not-admin'); return; }
      setGate('admin');
      await load(session.access_token);
    })();
  }, [load]);

  if (gate === 'loading') return <div className="min-h-screen pt-20 flex items-center justify-center text-slate-600"><Loader2 className="w-5 h-5 animate-spin" /></div>;
  if (gate === 'signed-out') return <GateMessage title="Sign in required" body="Sign in with an admin account to manage species." cta={{ href: '/login?next=/admin/species', label: 'Sign in' }} />;
  if (gate === 'not-admin') return <GateMessage title="Admins only" body="This page is for UAEAngler administrators." cta={{ href: '/', label: 'Back to home' }} />;

  return (
    <div className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-serif tracking-tight text-[#15313f]">Recorded species</h1>
        <p className="mt-1 text-slate-600">Fish confirmed from anglers’ reports. New reports to confirm are in <Link href="/admin/issues" className="underline">Issues</Link>.</p>
        {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
        {!rows.length && !error && <p className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-slate-600">No species recorded yet. They appear here once you confirm a report.</p>}
        <div className="mt-6 space-y-6">
          {rows.map(r => <SpeciesEditor key={r.id} row={r} token={token!} onSaved={nr => setRows(cur => cur.map(x => x.id === nr.id ? nr : x))} onRemoved={id => setRows(cur => cur.filter(x => x.id !== id))} />)}
        </div>
      </div>
    </div>
  );
}

function SpeciesEditor({ row, token, onSaved, onRemoved }: { row: Row; token: string; onSaved: (r: Row) => void; onRemoved: (id: string) => void }) {
  const [f, setF] = useState({ name: row.name, scientific_name: row.scientific_name, family: row.family ?? '', status: row.status, description: row.description ?? '' });
  const [busy, setBusy] = useState<null | 'save' | 'translate' | 'photo' | 'remove'>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const languages = Object.keys(row.translations ?? {}).length;
  const changed = f.name !== row.name || f.scientific_name !== row.scientific_name || f.family !== (row.family ?? '') || f.status !== row.status || f.description !== (row.description ?? '');

  async function call(kind: typeof busy, init: RequestInit, done: (body: { species?: Row; languages?: number }) => string) {
    setBusy(kind); setMsg(null);
    const res = await fetch('/api/admin/discovered-species', { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) { setMsg({ ok: false, text: body.error ?? 'Something went wrong.' }); return; }
    if (body.species) onSaved(body.species);
    setMsg({ ok: true, text: done(body) });
  }
  const json = { 'Content-Type': 'application/json' };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start gap-5">
        <div className="w-40 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {row.photo_url ? <img src={row.photo_url} alt={row.name} className="aspect-[4/3] w-full rounded-lg object-cover" /> : <div className="flex aspect-[4/3] items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">No photo</div>}
          <label className={`mt-2 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            {busy === 'photo' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}Replace photo
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => {
              const file = e.target.files?.[0]; e.target.value = '';
              if (!file) return;
              const form = new FormData(); form.append('action', 'photo'); form.append('id', row.id); form.append('file', file);
              call('photo', { method: 'POST', body: form }, () => 'Photo replaced.');
            }} />
          </label>
        </div>
        <div className="min-w-[16rem] flex-1 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name"><input className="coastal-input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Scientific name"><input className="coastal-input italic" value={f.scientific_name} onChange={e => setF({ ...f, scientific_name: e.target.value })} /></Field>
            <Field label="Family"><input className="coastal-input" value={f.family} onChange={e => setF({ ...f, family: e.target.value })} /></Field>
            <Field label="Status"><select className="coastal-input" value={f.status} onChange={e => setF({ ...f, status: e.target.value as Status })}>{(Object.keys(STATUS_LABEL) as Status[]).map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></Field>
          </div>
          <Field label="Description (English)"><textarea className="coastal-input min-h-[7rem]" maxLength={2000} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
          <p className="text-xs text-slate-500">
            First recorded {new Date(row.first_seen_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · Translated into {languages} of 10 languages
            {changed && languages > 0 && ' · after saving a new name or description, translate again'}
            {' · '}<Link href={`/species/${row.slug}`} target="_blank" className="inline-flex items-center gap-1 underline">Public page<ExternalLink className="h-3 w-3" /></Link>
          </p>
          {msg && <p className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? 'bg-teal-50 text-teal-900' : 'bg-red-50 text-red-800'}`}>{msg.text}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={!changed || !!busy} onClick={() => call('save', { method: 'PATCH', headers: json, body: JSON.stringify({ id: row.id, ...f, family: f.family || null, description: f.description || null }) }, () => 'Saved.')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#23675e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#174e47] disabled:opacity-50">
              {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save
            </button>
            <button disabled={changed || !!busy || !row.description} title={changed ? 'Save first' : undefined} onClick={() => call('translate', { method: 'POST', headers: json, body: JSON.stringify({ action: 'translate', id: row.id }) }, b => `Translated into ${b.languages} languages.`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#15313f] hover:bg-slate-50 disabled:opacity-50">
              {busy === 'translate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}Translate again
            </button>
            <span className="flex-1" />
            {!confirmRemove
              ? <button disabled={!!busy} onClick={() => setConfirmRemove(true)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" />Remove</button>
              : <span className="flex items-center gap-2 text-sm text-slate-700">Remove from the species guide? The anglers’ reports are kept.
                  <button disabled={!!busy} onClick={async () => {
                    setBusy('remove'); setMsg(null);
                    const res = await fetch('/api/admin/discovered-species', { method: 'DELETE', headers: { Authorization: `Bearer ${token}`, ...json }, body: JSON.stringify({ id: row.id }) });
                    const body = await res.json().catch(() => ({}));
                    setBusy(null);
                    if (!res.ok) { setMsg({ ok: false, text: body.error ?? 'Could not remove.' }); setConfirmRemove(false); return; }
                    onRemoved(row.id);
                  }} className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800">{busy === 'remove' ? 'Removing…' : 'Yes, remove'}</button>
                  <button onClick={() => setConfirmRemove(false)} className="rounded-lg px-2 py-1.5 text-slate-600 hover:bg-slate-100">Cancel</button>
                </span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="coastal-label mb-1.5">{label}</span>{children}</label>;
}

function GateMessage({ title, body, cta }: { title: string; body: string; cta: { href: string; label: string } }) {
  return (
    <div className="min-h-screen pt-20 px-4 flex items-center justify-center">
      <div className="text-center max-w-md">
        <Shield className="w-12 h-12 mx-auto mb-4 text-slate-600" />
        <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{title}</h1>
        <p className="text-slate-600 mb-6">{body}</p>
        <Link href={cta.href} className="inline-block bg-[#23675e] hover:bg-[#174e47] text-white px-5 py-2.5 rounded-lg font-semibold transition-colors">{cta.label}</Link>
      </div>
    </div>
  );
}
