'use client';
import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/supabase';
import { currentLicence, GOODS, GOODS_LABEL, type Licence } from '@/lib/dealer-licence';
import { useT } from '@/components/I18nProvider';
import { intlLocale } from '@/lib/i18n/config';

const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 text-slate-900 [color-scheme:light]';
type T = (key: string, vars?: Record<string, string | number>) => string;
const day = (d: string, loc: string) => new Date(d).toLocaleDateString(loc, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const goodsLabel = (t: T, x: string) => (x in GOODS_LABEL ? t(`dealer.goods_${x.toLowerCase()}`) : x);
const names = (t: T, g: string[]) => g.map(x => goodsLabel(t, x)).join(', ');
/** The trade licence comes first: it decides what a dealer may show, and nobody pays before it is approved. */
export default function DealerLicence({ onState }: { onState: (s: 'loading' | 'out' | 'none' | 'ok' | 'error') => void }) {
  const { t, locale } = useT(); const loc = intlLocale(locale);
  const [list, setList] = useState<Licence[] | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState(''), [version, setVersion] = useState(0);
  const [today] = useState(() => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10));
  useEffect(() => {
    let live = true;
    (async () => {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) { if (live) onState('out'); return; }
      const r = await fetch('/api/dealers/licence', { headers }), d = await r.json();
      if (!live) return;
      if (!r.ok) { onState(r.status === 401 ? 'out' : 'error'); return; }
      setList(d.licences); onState(currentLicence(d.licences, new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10)) ? 'ok' : 'none');
    })().catch(() => live && onState('error'));
    return () => { live = false; };
  }, [version, onState]);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true); setNote('');
    try { const r = await fetch('/api/dealers/licence', { method: 'POST', headers: await getAuthHeaders(), body: new FormData(form) }), d = await r.json(); if (!r.ok) throw new Error(d.error); form.reset(); setNote(t('dealer.sent')); setVersion(v => v + 1); }
    catch (x) { setNote(x instanceof Error && x.message ? x.message : t('dealer.try_again')); }
    setBusy(false);
  }
  if (!list) return null;
  const ok = currentLicence(list, today), waiting = list.find(l => l.status === 'pending'), refused = !waiting && list[0]?.status === 'rejected' ? list[0] : null;
  return <section className="mt-6 border-t border-slate-200 pt-5"><h3 className="font-semibold">{t('dealer.licence')}</h3>
    {ok && <p className="mt-2 rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{t('dealer.approved_until', { date: day(ok.expires_on, loc), goods: names(t, ok.covered) })}</p>}
    {waiting && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t('dealer.waiting', { business: waiting.business_name, goods: names(t, waiting.requested) })}</p>}
    {refused && <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">{t('dealer.not_approved', { note: refused.note ?? '' })}</p>}
    <details className="mt-3" open={!ok && !waiting}><summary className="cursor-pointer text-sm font-medium text-teal-800">{ok ? t('dealer.renew') : waiting ? t('dealer.different_copy') : t('dealer.send_licence')}</summary>
      <form onSubmit={send} className="mt-3 space-y-3 text-sm">
        <label className="block">{t('dealer.business_name')}<input name="businessName" required minLength={2} maxLength={100} className={field} /></label>
        <label className="block">{t('dealer.licence_no')}<input name="licenceNo" required minLength={3} maxLength={60} className={field} /></label>
        <label className="block">{t('dealer.activities')}<textarea name="activities" required minLength={5} maxLength={1000} rows={2} className={field} /></label>
        <fieldset><legend>{t('dealer.goods')}</legend><div className="mt-1 grid grid-cols-2 gap-2">{GOODS.map(g => <label key={g} className="flex items-center gap-2"><input type="checkbox" name="goods" value={g} className="h-5 w-5 accent-[#23675e]" />{goodsLabel(t, g)}</label>)}</div></fieldset>
        <label className="block">{t('dealer.file')}<input type="file" name="file" required accept="application/pdf,image/jpeg,image/png" className="mt-1 block text-sm" /></label>
        <label className="block">{t('dealer.expires')}<input type="date" name="expires" required min={today} className={field} /></label>
        <label className="flex items-start gap-2"><input type="checkbox" name="declared" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#23675e]" />{t('dealer.declare')}</label>
        <button disabled={busy} className="coastal-button w-full disabled:opacity-50">{busy ? t('dealer.sending') : t('dealer.send')}</button>
      </form></details>
    {note && <p role="status" className="mt-3 text-sm">{note}</p>}
  </section>;
}
