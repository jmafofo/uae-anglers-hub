import { Moon, Waves } from 'lucide-react';
import { biteForecast, type BiteDay } from '@/lib/bite-index';
import { SpotAlertButton } from '@/components/SpotAlertButton';
import ShareLinks from '@/components/ShareLinks';
import { SITE_URL } from '@/lib/seo';

const tone: Record<BiteDay['label'], string> = {
  Excellent: 'bg-teal-700', Good: 'bg-teal-500', Fair: 'bg-amber-400', Poor: 'bg-slate-300',
};

function dayName(date: string, i: number) {
  if (i === 0) return 'Today';
  if (i === 1) return 'Tomorrow';
  return new Date(`${date}T12:00:00+04:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Dubai' });
}

/** 7-day fish biting index for a spot. Renders nothing if the forecast is unavailable. */
export async function BiteForecast({ lat, lon, name, slug }: { lat: number; lon: number; name: string; slug: string }) {
  let days: BiteDay[];
  try { days = (await biteForecast(lat, lon)).days; } catch { return null; }
  const best = days.reduce((a, b) => (b.score > a.score ? b : a), days[0]);
  return (
    <section className="mb-10" aria-labelledby="bite-heading">
      <h2 id="bite-heading" className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-1">Fish biting index</h2>
      <p className="text-slate-600 text-sm mb-4">
        Best day at {name} this week: <strong className="text-[#15313f]">{dayName(best.date, days.indexOf(best))}</strong>
        {best.best[0] && <>, {best.best[0].start}–{best.best[0].end}</>}.
      </p>
      <SpotAlertButton spotKey={slug} name={name} latitude={lat} longitude={lon} />
      <ol className="grid gap-2">
        {days.map((d, i) => (
          <li key={d.date} className="grid grid-cols-[6.5rem_1fr] items-center gap-3 rounded-xl bg-white border border-slate-200 px-4 py-3 sm:grid-cols-[7rem_10rem_1fr]">
            <span className="text-sm font-semibold text-[#15313f]">{dayName(d.date, i)}</span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-20 rounded-full bg-slate-100 overflow-hidden" aria-hidden><span className={`block h-full ${tone[d.label]}`} style={{ width: `${d.score}%` }} /></span>
              <span className="text-sm text-slate-700">{d.score} · {d.label}</span>
            </span>
            <span className="col-span-2 text-xs text-slate-600 sm:col-span-1">
              {d.best.length
                ? <>Best {d.best.slice(0, 2).map(w => `${w.start}–${w.end}`).join(' and ')}{d.best[0].reasons.length > 0 && <> · {d.best[0].reasons.slice(0, 3).join(', ').toLowerCase()}</>}</>
                : d.unsafeHours > 12 ? 'Too windy or rough for most of the day' : 'No standout window'}
              <span className="ml-2 inline-flex items-center gap-1 text-slate-500"><Moon size={12} aria-hidden />{d.moon.phase}</span>
              {d.tides.high.length > 0 && <span className="ml-2 inline-flex items-center gap-1 text-slate-500"><Waves size={12} aria-hidden />High {d.tides.high.join(', ')}</span>}
            </span>
          </li>
        ))}
      </ol>
      <ShareLinks
        className="mt-5"
        label="Tell your fishing group"
        text={`Best day to fish at ${name} this week: ${dayName(best.date, days.indexOf(best))}${best.best[0] ? `, ${best.best[0].start}–${best.best[0].end}` : ''} (biting index ${best.score}, ${best.label.toLowerCase()}).`}
        url={`${SITE_URL}/spots/${slug}`}
      />
      <p className="mt-3 text-xs text-slate-500">From tide movement, moon timing, dawn and dusk, moon phase and pressure, cut for wind and waves. A guide, not a promise. Tide times are modelled and can differ from local tables.</p>
    </section>
  );
}
