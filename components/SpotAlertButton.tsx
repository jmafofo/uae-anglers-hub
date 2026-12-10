'use client';
import { useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';

type Props = { spotKey: string; name: string; latitude: number; longitude: number };

/** Follow a spot for "go fishing" alerts, sent to the Ocean Sentinel app the evening before a strong day. */
export function SpotAlertButton({ spotKey, name, latitude, longitude }: Props) {
  const [token, setToken] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let live = true;
    getSupabase().auth.getSession().then(async ({ data }) => {
      const t = data.session?.access_token ?? null;
      if (!live || !t) return;
      setToken(t);
      const r = await fetch('/api/spot-alerts', { headers: { Authorization: `Bearer ${t}` } });
      const d = r.ok ? await r.json() : { spots: [] };
      if (live) setOn(d.spots.some((s: { spot_key: string }) => s.spot_key === spotKey));
    });
    return () => { live = false; };
  }, [spotKey]);

  async function toggle() {
    if (!token) { window.location.href = `/login?next=${encodeURIComponent(`/spots/${spotKey}`)}`; return; }
    setBusy(true); setNote('');
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    const r = on
      ? await fetch(`/api/spot-alerts?spot=${encodeURIComponent(spotKey)}`, { method: 'DELETE', headers })
      : await fetch('/api/spot-alerts', { method: 'POST', headers, body: JSON.stringify({ spot_key: spotKey, name, latitude, longitude }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { setOn(!on); setNote(on ? '' : 'Done. Alerts arrive on your phone in the Ocean Sentinel app, signed in with this account.'); }
    else setNote(d.error ?? 'Something went wrong.');
    setBusy(false);
  }

  return (
    <div className="mb-4">
      <button onClick={toggle} disabled={busy} aria-pressed={on}
        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${on ? 'bg-[#23675e] text-white hover:bg-[#174e47]' : 'border border-slate-300 text-slate-700 hover:border-teal-700 hover:text-[#15313f]'}`}>
        {on ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
        {on ? 'Alerts on for this spot' : 'Alert me before a good fishing day'}
      </button>
      {note && <p className="mt-2 text-xs text-slate-600" role="status">{note}</p>}
    </div>
  );
}
