import { Moon, Waves, Thermometer, MoveRight } from 'lucide-react';
import { biteForecast, type BiteDay } from '@/lib/bite-index';
import type { SeaNow } from '@/lib/sea-data';
import { SpotAlertButton } from '@/components/SpotAlertButton';
import ShareLinks from '@/components/ShareLinks';
import { SITE_URL } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import { intlLocale } from '@/lib/i18n/config';

const tone: Record<BiteDay['label'], string> = {
  Excellent: 'bg-teal-700', Good: 'bg-teal-500', Fair: 'bg-amber-400', Poor: 'bg-slate-300',
};

type T = (key: string, vars?: Record<string, string | number>) => string;
const keyPart = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '_');

function dayName(date: string, i: number, t: T, locale: string) {
  if (i === 0) return t('bite.today');
  if (i === 1) return t('bite.tomorrow');
  return new Date(`${date}T12:00:00+04:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Dubai' });
}

/** 7-day fish biting index for a spot. Renders nothing if the forecast is unavailable. */
export async function BiteForecast({ lat, lon, name, slug }: { lat: number; lon: number; name: string; slug: string }) {
  let days: BiteDay[];
  let copernicus = false;
  let seaNow: SeaNow | null = null;
  try { const f = await biteForecast(lat, lon); days = f.days; copernicus = f.source.includes('Copernicus'); seaNow = f.seaNow ?? null; } catch { return null; }
  const best = days.reduce((a, b) => (b.score > a.score ? b : a), days[0]);
  const { t, locale } = await getT();
  const loc = intlLocale(locale);
  const day = (date: string, i: number) => dayName(date, i, t, loc);
  const label = (l: BiteDay['label']) => t(`bite.label_${l.toLowerCase()}`);
  const reason = (r: string) => t(`bite.reason_${keyPart(r)}`);
  const bestDay = day(best.date, days.indexOf(best));
  const bestWindow = best.best[0] ? `${best.best[0].start}–${best.best[0].end}` : '';
  return (
    <section className="mb-10" aria-labelledby="bite-heading">
      <h2 id="bite-heading" className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-1">{t('bite.title')}</h2>
      <p className="text-slate-600 text-sm mb-4">
        {bestWindow ? t('bite.best_day_window', { name, day: bestDay, window: bestWindow }) : t('bite.best_day', { name, day: bestDay })}
      </p>
      {seaNow && (seaNow.sst != null || seaNow.wave != null || seaNow.current != null) && (
        <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-sky-50 border border-sky-100 px-4 py-2.5 text-sm text-[#15313f]">
          <span className="font-semibold">{t('bite.sea_now')}</span>
          {seaNow.sst != null && <span className="inline-flex items-center gap-1"><Thermometer size={14} aria-hidden className="text-sky-700" />{t('bite.sea_water', { t: seaNow.sst })}</span>}
          {seaNow.wave != null && <span className="inline-flex items-center gap-1"><Waves size={14} aria-hidden className="text-sky-700" />{seaNow.period != null ? t('bite.sea_waves_period', { h: seaNow.wave, s: seaNow.period }) : t('bite.sea_waves', { h: seaNow.wave })}</span>}
          {seaNow.swell != null && seaNow.swell >= 0.1 && <span>{t('bite.sea_swell', { h: seaNow.swell })}</span>}
          {seaNow.current != null && <span className="inline-flex items-center gap-1"><MoveRight size={14} aria-hidden className="text-sky-700" />{t('bite.sea_current', { kn: seaNow.current })}</span>}
        </p>
      )}
      <SpotAlertButton spotKey={slug} name={name} latitude={lat} longitude={lon} />
      <ol className="grid gap-2">
        {days.map((d, i) => (
          <li key={d.date} className="grid grid-cols-[6.5rem_1fr] items-center gap-3 rounded-xl bg-white border border-slate-200 px-4 py-3 sm:grid-cols-[7rem_10rem_1fr]">
            <span className="text-sm font-semibold text-[#15313f]">{day(d.date, i)}</span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-20 rounded-full bg-slate-100 overflow-hidden" aria-hidden><span className={`block h-full ${tone[d.label]}`} style={{ width: `${d.score}%` }} /></span>
              <span className="text-sm text-slate-700">{d.score} · {label(d.label)}</span>
            </span>
            <span className="col-span-2 text-xs text-slate-600 sm:col-span-1">
              {d.best.length
                ? <>{t('bite.best_windows', { windows: d.best.slice(0, 2).map(w => `${w.start}–${w.end}`).join(' · ') })}{d.best[0].reasons.length > 0 && <> · {d.best[0].reasons.slice(0, 3).map(reason).join(', ')}</>}</>
                : (d.seaUnknownHours ?? 0) > 12 ? <span className="font-medium text-amber-800">{t('bite.sea_unknown')}</span> : d.unsafeHours > 12 ? t('bite.too_rough') : t('bite.no_window')}
              <span className="ms-2 inline-flex items-center gap-1 text-slate-500"><Moon size={12} aria-hidden />{t(`bite.moon_${keyPart(d.moon.phase)}`)}</span>
              {d.sea?.waveMax != null && <span className="ms-2 text-slate-500">{t('bite.waves_up_to', { h: d.sea.waveMax })}</span>}
              {d.tides.high.length > 0 && <span className="ms-2 inline-flex items-center gap-1 text-slate-500"><Waves size={12} aria-hidden />{t('bite.high_tide', { times: d.tides.high.join(', ') })}</span>}
            </span>
          </li>
        ))}
      </ol>
      <ShareLinks
        className="mt-5"
        label={t('bite.share_label')}
        text={bestWindow ? t('bite.share_text_window', { name, day: bestDay, window: bestWindow, score: best.score, label: label(best.label) }) : t('bite.share_text', { name, day: bestDay, score: best.score, label: label(best.label) })}
        url={`${SITE_URL}/spots/${slug}`}
      />
      <p className="mt-3 text-xs text-slate-500">{t('bite.method_note')}</p>
      {/* Licence credit, kept in English like other data credits. */}
      {copernicus && <p className="mt-1 text-[11px] text-slate-400" dir="ltr">Sea data: E.U. Copernicus Marine Service Information</p>}
    </section>
  );
}
