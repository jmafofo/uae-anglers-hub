import Link from 'next/link';
import { Check } from 'lucide-react';
import { BUSINESS_PRICE_LABEL, dealerSignupOpen } from '@/lib/business-plan';
import { GEAR_COMMISSION_BPS, percent } from '@/lib/commerce';
import { publicMetadata } from '@/lib/seo';
import DealerPlan from './DealerPlan';
import { getT } from '@/lib/i18n/server';
import { rich } from '@/lib/i18n/rich';

export const metadata = publicMetadata('/dealers/join', 'Sell as a Dealer on UAEAngler', 'The Business plan for UAE tackle shops: unlimited listings and no commission for one monthly price.');
export const dynamic = 'force-dynamic';

const BENEFITS = ['dealer.benefit_1', 'dealer.benefit_2', 'dealer.benefit_3', 'dealer.benefit_4'];
const STEPS = [
  ['dealer.step1_title', 'dealer.step1_text'],
  ['dealer.step2_title', 'dealer.step2_text'],
  ['dealer.step3_title', 'dealer.step3_text'],
  ['dealer.step4_title', 'dealer.step4_text'],
];

export default async function DealerJoin({ searchParams }: { searchParams: Promise<{ checkout?: string | string[] }> }) {
  const { checkout } = await searchParams;
  const open = dealerSignupOpen();
  const { t, dir } = await getT();
  return <main dir={dir} className="min-h-screen bg-[#f5f8f7] pb-20 pt-24 text-slate-900"><div className="coastal-wrap py-6 sm:py-10">
    <div className="grid items-start gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
      <div>
        <p className="coastal-eyebrow">{t('dealer.eyebrow')}</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">{t('dealer.title')}</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-700">{t('dealer.intro')}</p>
        <ol className="mt-10 space-y-6">{STEPS.map(([title, text], i) => <li key={title} className="flex gap-4"><span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-900 text-sm font-semibold text-white">{i + 1}</span><div><h2 className="font-semibold">{t(title)}</h2><p className="mt-1 max-w-lg text-slate-700">{t(text)}</p></div></li>)}</ol>
      </div>
      <section aria-labelledby="plan" className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 id="plan" className="text-lg font-semibold">{t('dealer.plan_name')}</h2>
        <p className="mt-2 text-slate-700">{rich(t('dealer.price_month', { price: `<price>${BUSINESS_PRICE_LABEL}</price>` }), { price: c => <span className="font-serif text-4xl tracking-tight text-slate-900">{c}</span> })}</p>
        <ul className="mt-6 space-y-3">{BENEFITS.map(b => <li key={b} className="flex gap-3"><Check size={18} className="mt-0.5 shrink-0 text-teal-800" aria-hidden="true" />{t(b)}</li>)}</ul>
        <DealerPlan open={open} justPaid={checkout === 'complete'} priceLabel={BUSINESS_PRICE_LABEL} />
        <p className="mt-5 text-sm leading-relaxed text-slate-600">{t('dealer.renews')}</p>
        <p className="mt-3 text-sm text-slate-600">{rich(t('dealer.own_gear', { pct: percent(GEAR_COMMISSION_BPS) }), { link: c => <Link href="/shop/create" className="font-medium text-teal-800 underline underline-offset-4">{c}</Link> })}</p>
      </section>
    </div>
  </div></main>;
}
