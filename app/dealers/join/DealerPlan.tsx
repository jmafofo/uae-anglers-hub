'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import DealerLicence from './DealerLicence';
import { getAuthHeaders } from '@/lib/supabase';

type Plan = { active: boolean; canManage: boolean };
export default function DealerPlan({ open, justPaid, priceLabel }: { open: boolean; justPaid: boolean; priceLabel: string }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [waiting, setWaiting] = useState(justPaid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [licence, setLicence] = useState<'loading' | 'out' | 'none' | 'ok' | 'error'>('loading');

  useEffect(() => {
    let live = true, timer: ReturnType<typeof setTimeout>;
    async function load(tries: number) {
      const headers = await getAuthHeaders();
      if (!live) return;
      setSignedIn(Boolean(headers.Authorization));
      if (!headers.Authorization) { setWaiting(false); return; }
      const r = await fetch('/api/dealers/subscribe', { headers }).catch(() => null);
      const d: Plan | null = r?.ok ? await r.json() : null;
      if (!live) return;
      if (d) setPlan(d);
      // Only Stripe's confirmed payment activates the plan; the return page never does.
      if (justPaid && !d?.active && tries > 0) timer = setTimeout(() => load(tries - 1), 3000);
      else setWaiting(false);
    }
    load(10);
    return () => { live = false; clearTimeout(timer); };
  }, [justPaid]);

  async function go(path: string) {
    setBusy(true); setError('');
    try {
      const r = await fetch(path, { method: 'POST', headers: await getAuthHeaders() });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      location.href = d.url;
    } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); setBusy(false); }
  }
  const manage = plan?.canManage && <button type="button" disabled={busy} onClick={() => go('/api/dealers/portal')} className="coastal-button secondary w-full disabled:opacity-60">Manage billing or cancel</button>;

  return <div className="mt-6 space-y-3" aria-live="polite">
    {plan?.active ? <>
      <p className="rounded-lg bg-teal-50 p-4 text-sm font-medium text-teal-900">Your Business plan is active.</p>
      <Link href="/shop/create" className="coastal-button w-full">Post a listing</Link>{manage}
    </> : waiting ? <p className="rounded-lg bg-teal-50 p-4 text-sm text-teal-900">Confirming your payment with Stripe…</p>
      : justPaid && signedIn ? <><p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Your plan isn’t active yet. If you’ve been charged, please don’t pay again: refresh in a few minutes or email info@uaeangler.com.</p>{manage}</>
      : !open ? <><p className="text-sm text-slate-700">Sign-up opens soon. Tell us about your shop and we’ll let you know.</p><Link href="/contact" className="coastal-button w-full">Register your interest</Link>{manage}</>
      : signedIn === false ? <Link href="/login?next=/dealers/join" className="coastal-button w-full">Sign in to subscribe</Link>
      : <><button type="button" disabled={busy || !plan || licence !== 'ok'} onClick={() => go('/api/dealers/subscribe')} className="coastal-button w-full disabled:opacity-60">{busy ? 'Opening secure checkout…' : `Subscribe for ${priceLabel} a month`}</button>{manage}</>}
    {open && !plan?.active && licence === 'none' && <p className="text-sm text-slate-700">You can subscribe once your trade licence is approved.</p>}
    {licence === 'error' && <p role="alert" className="text-sm text-red-700">Your licence could not be loaded. Please refresh.</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {(open || plan?.active) && <DealerLicence onState={setLicence} />}
  </div>;
}
