'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import DealerLicence from './DealerLicence';
import { getAuthHeaders } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

type Plan = { active: boolean; canManage: boolean };
export default function DealerPlan({ open, justPaid, priceLabel }: { open: boolean; justPaid: boolean; priceLabel: string }) {
  const { t } = useT();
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
    } catch (e) { setError(e instanceof Error ? e.message : t('dealer.try_again')); setBusy(false); }
  }
  const manage = plan?.canManage && <button type="button" disabled={busy} onClick={() => go('/api/dealers/portal')} className="coastal-button secondary w-full disabled:opacity-60">{t('dealer.manage')}</button>;

  return <div className="mt-6 space-y-3" aria-live="polite">
    {plan?.active ? <>
      <p className="rounded-lg bg-teal-50 p-4 text-sm font-medium text-teal-900">{t('dealer.active')}</p>
      <Link href="/shop/create" className="coastal-button w-full">{t('dealer.post_listing')}</Link>{manage}
    </> : waiting ? <p className="rounded-lg bg-teal-50 p-4 text-sm text-teal-900">{t('dealer.confirming')}</p>
      : justPaid && signedIn ? <><p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{t('dealer.not_active')}</p>{manage}</>
      : !open ? <><p className="text-sm text-slate-700">{t('dealer.opens_soon')}</p><Link href="/contact" className="coastal-button w-full">{t('dealer.register_interest')}</Link>{manage}</>
      : signedIn === false ? <Link href="/login?next=/dealers/join" className="coastal-button w-full">{t('dealer.sign_in')}</Link>
      : <><button type="button" disabled={busy || !plan || licence !== 'ok'} onClick={() => go('/api/dealers/subscribe')} className="coastal-button w-full disabled:opacity-60">{busy ? t('dealer.opening_checkout') : t('dealer.subscribe', { price: priceLabel })}</button>{manage}</>}
    {open && !plan?.active && licence === 'none' && <p className="text-sm text-slate-700">{t('dealer.after_licence')}</p>}
    {licence === 'error' && <p role="alert" className="text-sm text-red-700">{t('dealer.licence_error')}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {(open || plan?.active) && <DealerLicence onState={setLicence} />}
  </div>;
}
