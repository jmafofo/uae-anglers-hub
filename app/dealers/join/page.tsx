import Link from 'next/link';
import { Check } from 'lucide-react';
import { BUSINESS_PRICE_LABEL, dealerSignupOpen } from '@/lib/business-plan';
import { GEAR_COMMISSION_BPS, percent } from '@/lib/commerce';
import { publicMetadata } from '@/lib/seo';
import DealerPlan from './DealerPlan';

export const metadata = publicMetadata('/dealers/join', 'Sell as a Dealer on UAEAngler', 'The Business plan for UAE tackle shops: unlimited listings and no commission for one monthly price.');
export const dynamic = 'force-dynamic';

const BENEFITS = ['Unlimited listings', 'No commission on gear you sell', 'Your listings appear under Tackle shops', 'Verified badge with an approved trade licence'];
const STEPS = [
  ['Send your trade licence', 'It must be valid and cover the goods you show. We check it before you pay.'],
  ['Subscribe', 'Start the Business plan once your licence is approved.'],
  ['List your gear', 'Add photos, brand, price and stock for the goods your licence covers.'],
  ['Sell', 'For now buyers contact you directly. We’ll help you set up payments when online checkout opens.'],
];

export default async function DealerJoin({ searchParams }: { searchParams: Promise<{ checkout?: string | string[] }> }) {
  const { checkout } = await searchParams;
  const open = dealerSignupOpen();
  return <main className="min-h-screen bg-[#f5f8f7] pb-20 pt-24 text-slate-900"><div className="coastal-wrap py-6 sm:py-10">
    <div className="grid items-start gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
      <div>
        <p className="coastal-eyebrow">For tackle shops</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">Put your shop in front of UAE anglers.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-700">One plan, one monthly price, and you keep what you sell for.</p>
        <ol className="mt-10 space-y-6">{STEPS.map(([title, text], i) => <li key={title} className="flex gap-4"><span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-900 text-sm font-semibold text-white">{i + 1}</span><div><h2 className="font-semibold">{title}</h2><p className="mt-1 max-w-lg text-slate-700">{text}</p></div></li>)}</ol>
      </div>
      <section aria-labelledby="plan" className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 id="plan" className="text-lg font-semibold">Business</h2>
        <p className="mt-2"><span className="font-serif text-4xl tracking-tight">{BUSINESS_PRICE_LABEL}</span> <span className="text-slate-700">a month</span></p>
        <ul className="mt-6 space-y-3">{BENEFITS.map(b => <li key={b} className="flex gap-3"><Check size={18} className="mt-0.5 shrink-0 text-teal-800" aria-hidden="true" />{b}</li>)}</ul>
        <DealerPlan open={open} justPaid={checkout === 'complete'} priceLabel={BUSINESS_PRICE_LABEL} />
        <p className="mt-5 text-sm leading-relaxed text-slate-600">Renews every month until you cancel. When online checkout opens, the card processing fee is deducted from each sale.</p>
        <p className="mt-3 text-sm text-slate-600">Selling your own gear? <Link href="/shop/create" className="font-medium text-teal-800 underline underline-offset-4">List it as an individual</Link>. There’s no monthly price, and a {percent(GEAR_COMMISSION_BPS)} commission on completed sales.</p>
      </section>
    </div>
  </div></main>;
}
