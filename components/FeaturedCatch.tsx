'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Trophy, ArrowUpRight, Camera } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { catchWeek } from '@/lib/catch-week';
import { useT } from '@/components/I18nProvider';
import { intlLocale } from '@/lib/i18n/config';

type Entry = {
  id: string; species: string; weight_kg: number; photo_url: string | null;
  photo_urls: string[] | null; caught_at: string;
  profiles: { display_name: string | null; username: string | null } | null;
};

// hideWhenEmpty: on the home page, show nothing rather than an empty board to first-time visitors.
export default function FeaturedCatch({ hideWhenEmpty = false }: { hideWhenEmpty?: boolean }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const { t, dir, locale } = useT();
  const [period, setPeriod] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const week = catchWeek(new Date(), intlLocale(locale));
        const { data, error } = await getSupabase().from('catches')
          .select('id, species, weight_kg, photo_url, photo_urls, caught_at, profiles(display_name, username)')
          .eq('is_public', true).gt('weight_kg', 0)
          .or('identification_status.eq.identified,identification_status.is.null')
          .gte('caught_at', week.start).lt('caught_at', week.end)
          .lte('caught_at', new Date().toISOString())
          .order('weight_kg', { ascending: false }).order('caught_at', { ascending: true }).order('id')
          .limit(3);
        if (!active) return;
        if (error) { setStatus('error'); return; }
        setPeriod(week.label);
        setEntries((data ?? []).map(row => ({ ...row, profiles: Array.isArray(row.profiles) ? row.profiles[0] ?? null : row.profiles })) as Entry[]);
        setStatus('ready');
      } catch { if (active) setStatus('error'); }
    }
    void load();
    return () => { active = false; };
  }, [locale]);
  const [winner, ...runnersUp] = entries;
  const image = winner?.photo_urls?.[0] || winner?.photo_url;
  if (hideWhenEmpty && !winner) return null;
  return <section dir={dir} className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#15313f] shadow-xl" aria-label={t('wall.title')}>
    <div className="border-b border-slate-200 p-5">
      <div className="flex items-center gap-2 text-teal-800"><Trophy size={18} /><h3 className="text-sm font-semibold uppercase tracking-widest">{t('wall.title')}</h3></div>
      <p className="mt-2 text-sm text-slate-600">{t('wall.period_uae_time', { period: period ?? t('wall.this_week') })}</p>
      <p className="mt-1 text-xs text-slate-600">{t('wall.subtitle')}</p>
    </div>
    {winner ? <>
      <Link href={`/catches/${winner.id}`} className="group block">
        {image && !imageError ? <div className="relative aspect-[4/3] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={t('wall.leader_alt', { species: winner.species })} loading="lazy" className="h-full w-full object-cover" onError={() => setImageError(true)} />
          <span className="absolute start-4 top-4 rounded-full bg-white px-4 py-2 text-sm font-semibold">{t('wall.first_this_week', { kg: winner.weight_kg })}</span>
        </div> : <div className="flex h-40 items-center justify-center bg-white"><Camera size={48} className="text-teal-800" /></div>}
        <div className="p-5"><p className="text-xl font-semibold group-hover:text-teal-800">{winner.species} · {winner.weight_kg} kg</p><p className="mt-1 text-sm text-slate-600">{t('wall.caught_by', { name: winner.profiles?.display_name || winner.profiles?.username || t('wall.a_community_angler') })}</p></div>
      </Link>
      {runnersUp.map((entry, index) => <Link key={entry.id} href={`/catches/${entry.id}`} className="flex items-center gap-3 border-t border-slate-200 px-5 py-3 hover:bg-slate-100"><span className="text-teal-800">#{index + 2}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm">{entry.species}</span><span className="text-xs text-slate-600">{entry.profiles?.display_name || entry.profiles?.username || t('wall.community_angler')}</span></span><strong className="text-sm">{entry.weight_kg} kg</strong></Link>)}
    </> : <div className="px-6 py-10 text-center" role="status"><Trophy className="mx-auto mb-4 text-teal-800" size={32} /><p className="font-medium">{status === 'loading' ? t('wall.loading') : status === 'error' ? t('wall.unavailable') : t('wall.crown_waiting')}</p><p className="mt-2 text-sm text-slate-600">{status === 'ready' ? t('wall.join_hint') : t('wall.public_hint')}</p><Link href="/log-catch" className="mt-5 inline-block rounded-lg bg-teal-200 px-4 py-2 text-sm font-semibold text-slate-900">{t('wall.log_catch')}</Link></div>}
    <Link href="/catch-of-the-month" className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm text-teal-800">{t('wall.vote_month')}<ArrowUpRight size={16} className="rtl:-scale-x-100" /></Link>
    <Link href="/hall-of-fame?period=week" className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm text-teal-800">{t('wall.hall_of_fame')}<ArrowUpRight size={16} className="rtl:-scale-x-100" /></Link>
  </section>;
}
