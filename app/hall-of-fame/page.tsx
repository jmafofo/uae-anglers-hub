import { intlLocale } from '@/lib/i18n/config';
import { getT } from '@/lib/i18n/server';
/* eslint-disable @next/next/no-img-element */
import type { Metadata } from 'next';
import Link from 'next/link';
import { Crown, Scale, Ruler, Timer, Trophy, MapPin, Award, Camera } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { catchWeek } from '@/lib/catch-week';
import { getWeeklyKings, reignLength, type CrownReign } from '@/lib/crowns';
import ShareVictory from '@/components/ShareVictory';

const BASE_METADATA = {
  title: 'Hall of Fame — UAE Anglers',
  description: 'The biggest catches of the week, month and year across the UAE. The top angler is shown at the top of the board.',
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const raw = await searchParams;
  const period = coerce(raw.period, ['week', 'month', 'year', 'all'] as const, 'week');
  if (period !== 'week') return BASE_METADATA;
  const [reign] = await getWeeklyKings(1);
  if (!reign) return BASE_METADATA;
  const params = new URLSearchParams({
    name: reign.name,
    species: reign.species ?? '',
    value: reign.weightKg != null ? `${reign.weightKg} kg` : '',
    week: reign.weekLabel,
  });
  return {
    ...BASE_METADATA,
    openGraph: { images: [`/api/og/victory?${params.toString()}`] },
  };
}

export const revalidate = 300;

type Period = 'week' | 'month' | 'year' | 'all';
type Metric = 'weight' | 'length';

type Entry = {
  rank: number;
  catch_id: string;
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  species: string | null;
  scientific_name: string | null;
  weight_kg: number | null;
  length_cm: number | null;
  photo_url: string | null;
  catch_emirate: string | null;
  location_name: string | null;
  caught_at: string;
};

type PageProps = {
  searchParams: Promise<{ period?: string; metric?: string; emirate?: string }>;
};

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week',  label: 'fame.p_week'  },
  { key: 'month', label: 'fame.p_month' },
  { key: 'year',  label: 'fame.p_year'  },
  { key: 'all',   label: 'fame.p_all'   },
];

function coerce<T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(v ?? '') ? (v as T) : fallback;
}

function initials(name: string | null): string {
  if (!name) return '?';
  return name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function metricValue(e: Entry, metric: Metric): string {
  if (metric === 'length' && e.length_cm != null) return `${e.length_cm} cm`;
  return e.weight_kg != null ? `${e.weight_kg} kg` : '—';
}

export default async function HallOfFamePage({ searchParams }: PageProps) {
  const raw = await searchParams;
  const period = coerce(raw.period, ['week', 'month', 'year', 'all'] as const, 'week');
  const metric = coerce(raw.metric, ['weight', 'length'] as const, 'weight');

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const week = catchWeek();
  let entries: Entry[];
  if (period === 'week') {
    let query = supabase.from('hall_of_fame_entries').select('*')
      .gte('caught_at', week.start).lt('caught_at', week.end)
      .lte('caught_at', new Date().toISOString())
      .order(metric === 'length' ? 'length_cm' : 'weight_kg', { ascending: false, nullsFirst: false })
      .order('caught_at', { ascending: true }).order('catch_id').limit(10);
    if (metric === 'length') query = query.not('length_cm', 'is', null);
    if (raw.emirate) query = query.eq('catch_emirate', raw.emirate);
    const { data } = await query;
    entries = (data ?? []).map((entry, index) => ({ ...entry, rank: index + 1 })) as Entry[];
  } else {
    const { data } = await supabase.rpc('hall_of_fame', {
      p_period: period, p_metric: metric, p_species: null,
      p_emirate: raw.emirate ?? null, p_limit: 10,
    });
    entries = (data ?? []) as Entry[];
  }
  const [king, ...rest] = entries;

  // Reign tracking (weekly, by weight — the crown's official metric)
  const reigns = period === 'week' && metric === 'weight' ? await getWeeklyKings(8) : [];
  const currentReign = king && reigns[0]?.userId === king.user_id ? reignLength(reigns, king.user_id) : 0;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://uaeangler.com';
  const msLeft = Date.parse(week.end) - Date.now();
  const { t, dir } = await getT();
  const defenseLeft = msLeft > 0 ? t('fame.time_left', { d: Math.floor(msLeft / 86400000), h: Math.floor((msLeft % 86400000) / 3600000) }) : null;

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 text-teal-800 text-sm font-medium mb-1">
            <Trophy className="w-4 h-4" />
            {t('fame.title')}
          </div>
          <h1 className="text-3xl font-serif tracking-tight text-[#15313f] mb-1">{t('fame.biggest')}</h1>
          <p className="text-slate-600">
            {t(`fame.lead_${period}`)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {PERIODS.map(p => (
            <Link
              key={p.key}
              href={`/hall-of-fame?period=${p.key}&metric=${metric}`}
              className={
                'px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ' +
                (p.key === period
                  ? 'bg-[#23675e] text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100')
              }
            >
              {t(p.label)}
            </Link>
          ))}
          <div className="mx-2 w-px bg-slate-100" />
          {(['weight', 'length'] as const).map(m => (
            <Link
              key={m}
              href={`/hall-of-fame?period=${period}&metric=${m}`}
              className={
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ' +
                (m === metric
                  ? 'bg-[#23675e] text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100')
              }
            >
              {m === 'weight' ? <Scale className="w-3.5 h-3.5" /> : <Ruler className="w-3.5 h-3.5" />}
              {m === 'weight' ? t('fame.heaviest') : t('fame.longest')}
            </Link>
          ))}
        </div>

        {entries.length === 0 ? (
          <div className="text-center py-24 text-slate-600 border border-dashed border-slate-200 rounded-2xl">
            <Camera className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="text-lg mb-1">{t(`fame.none_${period}`)}</p>
            <p className="text-sm">{t('fame.enter_hint')}</p>
          </div>
        ) : (
          <>
            {king && (
              <KingPodium
                entry={king}
                metric={metric}
                reign={currentReign}
                defenseLeft={period === 'week' ? defenseLeft : null}
                shareText={
                  period === 'week'
                    ? t('fame.share_week', { name: king.display_name ?? king.username ?? t('fame.an_angler'), value: metricValue(king, metric), species: king.species ?? '' })
                    : t('fame.share_other', { name: king.display_name ?? king.username ?? t('fame.an_angler'), value: metricValue(king, metric), species: king.species ?? '' })
                }
                shareUrl={`${appUrl}/hall-of-fame`}
              />
            )}
            {rest.length > 0 && (
              <ol className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                {rest.map(e => (
                  <RankRow key={e.catch_id} entry={e} metric={metric} />
                ))}
              </ol>
            )}
            {reigns.length > 1 && <PreviousReigns reigns={reigns.slice(1)} />}
          </>
        )}
      </div>
    </div>
  );
}

async function KingPodium({
  entry,
  metric,
  reign,
  defenseLeft,
  shareText,
  shareUrl,
}: {
  entry: Entry;
  metric: Metric;
  reign: number;
  defenseLeft: string | null;
  shareText: string;
  shareUrl: string;
}) {
  const { t } = await getT();
  const name = entry.display_name ?? entry.username ?? t('fame.anonymous');
  return (
    <Link
      href={entry.username ? `/profile/${entry.username}` : `#`}
      className="block relative overflow-hidden rounded-2xl border border-[#d9c48f] bg-white p-6 md:p-8 group"
    >
      
      <div className="relative flex flex-col md:flex-row items-center gap-6">
        <div className="relative shrink-0">
          <div className="w-28 h-28 rounded-full border border-[#c9ab63] p-1">
            <div className="w-full h-full rounded-full overflow-hidden bg-white flex items-center justify-center">
              {entry.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={entry.avatar_url} alt={name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-amber-300">{initials(name)}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 text-center md:text-start">
          <div className="text-amber-800 text-xs font-bold tracking-wider mb-1">
            {t('fame.first')}
            {reign > 1 && <span className="ms-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-800">{t('fame.reigning', { n: reign })}</span>}
            {reign === 1 && <span className="ms-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-800">{t('fame.new_leader')}</span>}
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-[#15313f] mb-1">{name}</h2>
          <div className="text-amber-800 text-sm mb-3">
            {entry.species ?? t('fame.unknown_species')}
            {entry.scientific_name && (
              <em className="text-slate-600 ms-1">({entry.scientific_name})</em>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-800 px-3 py-1.5 rounded-lg font-bold">
              {metric === 'length' ? <Ruler className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
              {metricValue(entry, metric)}
            </span>
            {entry.catch_emirate && (
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <MapPin className="w-3.5 h-3.5" />
                {entry.catch_emirate}
              </span>
            )}
            {defenseLeft && (
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <Timer className="w-3.5 h-3.5 text-amber-800" />
                {t('fame.resets_in', { time: defenseLeft })}
              </span>
            )}
          </div>
          <div className="mt-4">
            <ShareVictory text={shareText} url={shareUrl} />
          </div>
        </div>

        {entry.photo_url && (
          <img src={entry.photo_url} alt={t('fame.catch_of', { name })} className="h-44 w-full shrink-0 rounded-xl object-cover md:h-48 md:w-64" />
        )}
      </div>
    </Link>
  );
}

async function PreviousReigns({ reigns }: { reigns: CrownReign[] }) {
  const { t } = await getT();
  return (
    <section className="mt-10">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold tracking-wider text-amber-800 uppercase">
        <Award className="h-4 w-4" /> {t('fame.previous')}
      </h2>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {reigns.map(r => (
          <Link
            key={r.weekStart}
            href={r.username ? `/profile/${r.username}` : '#'}
            className="group w-44 shrink-0 rounded-xl border border-amber-400/20 bg-gradient-to-b from-amber-500/5 to-transparent p-4 transition-colors hover:border-amber-400/40"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-amber-500/15 text-sm font-bold text-amber-800">
              {r.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.avatarUrl} alt={r.name} className="h-full w-full object-cover" />
              ) : (
                initials(r.name)
              )}
            </div>
            <div className="truncate font-semibold text-[#15313f] group-hover:text-amber-800">{r.name}</div>
            <div className="truncate text-xs text-slate-600">{r.species ?? t('fame.unknown')}{r.weightKg != null ? ` · ${r.weightKg} kg` : ''}</div>
            <div className="mt-1.5 text-[11px] text-slate-600">{r.weekLabel}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}

async function RankRow({ entry, metric }: { entry: Entry; metric: Metric }) {
  const { t, locale } = await getT();
  const name = entry.display_name ?? entry.username ?? t('fame.anonymous');
  return (
    <li>
      <Link
        href={entry.username ? `/profile/${entry.username}` : `#`}
        className="flex items-center gap-4 p-4 hover:bg-slate-100 transition-colors"
      >
        <div className="w-8 text-center text-slate-600 font-bold text-sm">#{entry.rank}</div>
        <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center shrink-0">
          {entry.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={entry.avatar_url} alt={name} className="w-full h-full object-cover" />
          ) : (
            <span className="text-sm font-bold text-slate-700">{initials(name)}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[#15313f] font-semibold truncate">{name}</div>
          <div className="text-slate-600 text-sm truncate">
            {entry.species ?? t('fame.unknown')}{entry.catch_emirate ? ` · ${entry.catch_emirate}` : ''}
          </div>
        </div>
        <div className="text-end shrink-0">
          <div className="text-teal-800 font-bold">{metricValue(entry, metric)}</div>
          <div className="text-slate-600 text-xs">
            {new Date(entry.caught_at).toLocaleDateString(locale === 'en' ? 'en-GB' : intlLocale(locale), { day: 'numeric', month: 'short' })}
          </div>
        </div>
      </Link>
    </li>
  );
}
