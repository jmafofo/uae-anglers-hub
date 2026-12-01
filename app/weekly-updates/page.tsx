import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { publicMetadata } from '@/lib/seo';
import { composeIssues } from '@/lib/weekly-send';
import { FOOTNOTE, addDays, label, weekStartFor } from '@/lib/weekly-update';

export const revalidate = 3600;
export const metadata = publicMetadata('/weekly-updates', 'Weekly UAE Fishing Update', 'Moon phases and tides, sea and wind, and official fishing rule changes for the week ahead in the UAE.');

export default async function WeeklyUpdates() {
  const week = weekStartFor(new Date());
  const issue = await composeIssues(week, true).then(i => i.both).catch(() => null);
  const h = 'mt-10 font-serif text-3xl text-[#15313f]';
  const list = (items: { title: string; text: string }[]) => <dl className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{items.map(i => <div key={i.title} className="py-4 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-6"><dt className="font-semibold text-[#15313f]">{i.title}</dt><dd className="mt-1 text-slate-700 sm:mt-0">{i.text}</dd></div>)}</dl>;
  return <main className="min-h-screen bg-white pb-16">
    <PageHero eyebrow="Weekly update" title="Your fishing week" photo={{ src: '/strips/uaq-coastline.jpg', alt: 'Coastline at Umm Al Quwain', caption: 'Umm Al Quwain' }}
      intro={`${label(week)} to ${label(addDays(week, 6))}: moon, sea and rule changes.`}>
      <Link href="/settings?tab=notifications" className="coastal-button">Get it by email</Link>
      <p className="mt-3 text-sm text-slate-600">At most one email a week, and none in a quiet week.</p>
    </PageHero>
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {!issue ? <p className="mt-10 text-slate-700">This week’s update is unavailable. Please try again shortly.</p> : <>
        {issue.rules.length > 0 && <><h2 className={h}>Rules and laws</h2><ul className="mt-4 space-y-4">{issue.rules.map(r => <li key={r.url}><p className="font-semibold text-[#15313f]">{r.headline}</p>{r.summary && <p className="text-slate-700">{r.summary}</p>}<a href={r.url} className="text-teal-800 underline">Read the official notice ({r.source})</a></li>)}</ul></>}
        <h2 className={h}>Moon and tides</h2>{list(issue.moon)}
        <h2 className={h}>Sea and weather</h2>{issue.weather.length ? <>{list(issue.weather)}<p className="mt-3 text-sm text-slate-600">Forecast data: <a href="https://open-meteo.com/" className="text-teal-800 underline">Open-Meteo</a>, CC BY 4.0</p></> : <p className="mt-4 text-slate-700">The forecast is unavailable. <Link href="/weather" className="text-teal-800 underline">See current conditions</Link>.</p>}
        <p className="mt-6 text-sm text-slate-600">{FOOTNOTE}</p></>}
    </div>
  </main>;
}
