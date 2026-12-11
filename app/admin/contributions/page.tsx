'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { by, useListTools } from '@/components/admin/ListTools';
import { Shield, Check, X, MapPin, Loader2, ExternalLink, ChevronLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Contribution = {
  id: string;
  user_id: string;
  name: string;
  emirate: string | null;
  latitude: number;
  longitude: number;
  access_type: string | null;
  description: string | null;
  photo_url: string | null;
  target_species: string[] | null;
  access_notes?: string | null;
  best_time?: string | null;
  parking_lat?: number | null;
  parking_lon?: number | null;
  source?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  created_at: string;
  submitter?: {
    username: string | null;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
};

type Gate = 'loading' | 'signed-out' | 'not-admin' | 'admin';

export default function AdminContributionsPage() {
  const [gate, setGate] = useState<Gate>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [items, setItems] = useState<Contribution[]>([]);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const { list, tools } = useListTools(items, { noun: 'spots', text: c => `${c.name} ${c.emirate ?? ''} ${c.description ?? ''}`, filters: { Emirate: Object.fromEntries(['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'].map(e => [e, (c: Contribution) => c.emirate === e])) }, sorts: { 'Oldest first': by(c => c.created_at), 'Newest first': by(c => c.created_at, true), 'Name A to Z': by(c => c.name) } });

  const load = useCallback(async (accessToken: string, status: typeof tab) => {
    setError(null);
    const res = await fetch(`/api/admin/contributions?status=${status}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? 'Failed to load');
      setItems([]);
      return;
    }
    setItems(body.contributions ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setGate('signed-out'); return; }
      setToken(session.access_token);

      const { data: profile } = await supabase
        .from('profiles')
        .select('is_admin')
        .eq('id', session.user.id)
        .single();
      if (!profile?.is_admin) { setGate('not-admin'); return; }

      setGate('admin');
      await load(session.access_token, 'pending');
    })();
  }, [load]);

  useEffect(() => {
    if (gate === 'admin' && token) load(token, tab);
  }, [tab, gate, token, load]);

  async function review(id: string, action: 'approve' | 'reject', currentName = '') {
    if (!token) return;
    const notes = action === 'reject'
      ? (window.prompt('Reason for rejection (optional, shown to submitter):') ?? null)
      : null;
    // The spot's name as it will appear on the site and in the app.
    const name = action === 'approve' ? window.prompt('Name of the spot as anglers will see it:', currentName) : null;
    if (action === 'approve' && !name?.trim()) return;

    setPendingId(id);
    setError(null);
    const res = await fetch(`/api/admin/contributions/${id}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action, admin_notes: notes, ...(name ? { name: name.trim() } : {}) }),
    });
    const body = await res.json();
    setPendingId(null);
    if (!res.ok) { setError(body.error ?? 'Review failed'); return; }
    setItems(cur => cur.filter(c => c.id !== id));
  }

  if (gate === 'loading') {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (gate === 'signed-out') {
    return (
      <GateMessage
        title="Sign in required"
        body="The admin console is only available to signed-in administrators."
        cta={{ href: '/login?next=/admin/contributions', label: 'Sign in' }}
      />
    );
  }

  if (gate === 'not-admin') {
    return (
      <GateMessage
        title="Admins only"
        body="Your account does not have admin privileges."
        cta={{ href: '/', label: 'Back to home' }}
      />
    );
  }

  return (
    <div className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-4xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-1 text-slate-600 hover:text-[#15313f] text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Home
        </Link>

        <div className="mb-8">
          <div className="flex items-center gap-2 text-teal-800 text-sm font-medium mb-1">
            <Shield className="w-4 h-4" />
            Admin
          </div>
          <h1 className="text-3xl font-serif tracking-tight text-[#15313f] mb-1">Spot contributions</h1>
          <p className="text-slate-600">Review and approve community-suggested fishing spots.</p>
        </div>

        <div className="flex gap-2 mb-6">
          {(['pending', 'approved', 'rejected'] as const).map(s => (
            <button
              key={s}
              onClick={() => setTab(s)}
              className={
                'px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors capitalize ' +
                (tab === s
                  ? 'bg-[#23675e] text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100')
              }
            >
              {s}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-sm">
            {error}
          </div>
        )}

        {items.length > 0 && tools}
        {items.length === 0 ? (
          <div className="text-center py-20 text-slate-600 border border-dashed border-slate-200 rounded-2xl">
            <p className="text-lg">No {tab} contributions.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map(c => (
              <ContributionCard
                key={c.id}
                c={c}
                disabled={pendingId === c.id}
                onApprove={() => review(c.id, 'approve', c.name)}
                onReject={() => review(c.id, 'reject')}
                readOnly={tab !== 'pending'}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ContributionCard({
  c, onApprove, onReject, disabled, readOnly,
}: {
  c: Contribution;
  onApprove: () => void;
  onReject: () => void;
  disabled: boolean;
  readOnly: boolean;
}) {
  const submitter = c.submitter?.display_name ?? c.submitter?.username ?? 'Unknown angler';
  const mapsUrl = `https://www.google.com/maps/@${c.latitude},${c.longitude},500m/data=!3m1!1e3`;
  const parkingUrl = c.parking_lat != null && c.parking_lon != null ? `https://www.google.com/maps/dir/?api=1&origin=${c.parking_lat},${c.parking_lon}&destination=${c.latitude},${c.longitude}&travelmode=walking` : null;

  return (
    <li className="p-4 rounded-2xl border border-slate-200 bg-white">
      <div className="flex gap-4">
        {c.photo_url ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={c.photo_url}
            alt={c.name}
            className="w-24 h-24 md:w-32 md:h-32 object-cover rounded-lg border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 text-xs shrink-0">
            No photo
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-[#15313f] font-bold text-lg">{c.name}</h3>
              <div className="text-slate-600 text-sm">
                by {submitter}
                {c.emirate && <> · <span className="text-slate-700">{c.emirate}</span></>}
                {c.access_type && <> · <span className="text-slate-600">{c.access_type}</span></>}
              </div>
            </div>
            <a
              href={mapsUrl}
              target="_blank" rel="noopener noreferrer"
              
              className="inline-flex items-center gap-1 text-teal-800 hover:text-teal-800 text-sm"
            >
              <MapPin className="w-3.5 h-3.5" />
              {c.latitude.toFixed(5)}, {c.longitude.toFixed(5)}
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {c.description && (
            <p className="text-slate-700 text-sm mt-2 line-clamp-3">{c.description}</p>
          )}

          {c.access_notes && <p className="text-slate-700 text-sm mt-2"><span className="font-semibold">How to get there:</span> {c.access_notes}</p>}
          {c.best_time && <p className="text-slate-700 text-sm mt-1"><span className="font-semibold">Best time:</span> {c.best_time}</p>}
          {parkingUrl && <a href={parkingUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-teal-800 underline">Parking or launch point marked: check the walk to the spot <ExternalLink className="w-3 h-3" /></a>}
          {c.source === 'catch_cluster' && <p className="text-xs text-slate-600 mt-1">Found from several anglers&apos; catches close together; give it a proper name before approving.</p>}
          <p className="text-xs text-slate-500 mt-1">The coordinates link opens satellite view: check the pin is on the water&apos;s edge or the right reef before approving.</p>

          {c.target_species && c.target_species.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {c.target_species.map(s => (
                <span key={s} className="text-xs px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-800 border border-teal-500/20">
                  {s}
                </span>
              ))}
            </div>
          )}

          {c.admin_notes && (
            <p className="text-xs text-slate-600 mt-2 italic">Admin note: {c.admin_notes}</p>
          )}

          {!readOnly && (
            <div className="mt-3 flex gap-2">
              <button
                onClick={onApprove}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 bg-teal-800 hover:bg-teal-800 disabled:opacity-40 text-white px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
              >
                {disabled ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Approve
              </button>
              <button
                onClick={onReject}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 disabled:opacity-40 text-red-700 border border-red-500/30 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Reject
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function GateMessage({
  title, body, cta,
}: { title: string; body: string; cta: { href: string; label: string } }) {
  return (
    <div className="min-h-screen pt-20 px-4 flex items-center justify-center">
      <div className="text-center max-w-md">
        <Shield className="w-12 h-12 mx-auto mb-4 text-slate-600" />
        <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{title}</h1>
        <p className="text-slate-600 mb-6">{body}</p>
        <Link
          href={cta.href}
          className="inline-block bg-[#23675e] hover:bg-[#174e47] text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
        >
          {cta.label}
        </Link>
      </div>
    </div>
  );
}
