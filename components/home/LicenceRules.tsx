import Link from 'next/link';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';
import { getT } from '@/lib/i18n/server';
import { intlLocale } from '@/lib/i18n/config';
import { RULES_CHECKED } from '@/lib/licence-rules';

const CARDS = [
  ['licence.ad_title', 'licence.ad_text'],
  ['licence.dxb_title', 'licence.dxb_text'],
  ['licence.north_title', 'licence.north_text'],
] as const;

// Home page block: what licence you need, by emirate, linked to the full sourced rules.
export async function LicenceRules() {
  const { t, locale } = await getT();
  const date = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(RULES_CHECKED));
  return <section aria-labelledby="licence-heading" className="coastal-wrap coastal-section">
    <div className="coastal-section-heading"><div><p className="coastal-eyebrow">{t('licence.eyebrow')}</p><h2 id="licence-heading">{t('licence.title')}</h2><p>{t('licence.text')}</p></div><Link className="coastal-text-link" href="/regulations">{t('licence.link')}</Link></div>
    <div className="grid gap-5 md:grid-cols-3">{CARDS.map(([title, text]) => <Link key={title} href="/fishing-licence" className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-teal-700">
      <div className="flex items-center gap-2 text-teal-800"><ShieldCheck size={20} strokeWidth={1.6} /><h3 className="font-semibold text-slate-900">{t(title)}</h3></div>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{t(text)}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-teal-800 group-hover:underline">{t('lic.how_link')}<ArrowUpRight size={15} className="rtl:-scale-x-100" /></span>
    </Link>)}</div>
    <p className="mt-5 text-sm text-slate-600">{t('licence.everywhere')}</p>
    <p className="mt-1 text-xs text-slate-500">{t('licence.checked', { date })}</p>
  </section>;
}
