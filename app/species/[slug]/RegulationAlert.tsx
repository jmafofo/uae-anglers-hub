import Link from 'next/link';
import { AlertTriangle, ShieldAlert, Ruler, ExternalLink, Ban } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { getT } from '@/lib/i18n/server';
import { intlLocale, type Locale } from '@/lib/i18n/config';

interface Regulation {
  id: string;
  title: string;
  regulation_type: string;
  description: string | null;
  ban_start_month: number | null;
  ban_start_day: number | null;
  ban_end_month: number | null;
  ban_end_day: number | null;
  ban_scope: string | null;
  min_size_cm: number | null;
  min_weight_kg: number | null;
  authority: string | null;
  legal_ref: string | null;
  source_url: string | null;
}

const MONTH_NAMES = [
  '', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "Month day" in the reader's language; English keeps its original "January 1" style. */
function monthDay(locale: Locale, month: number, day: number): string {
  if (locale === 'en') return `${MONTH_NAMES[month]} ${day}`;
  return new Date(Date.UTC(2001, month - 1, day)).toLocaleDateString(intlLocale(locale), { month: 'long', day: 'numeric', timeZone: 'UTC' });
}

function formatBanPeriod(reg: Regulation, locale: Locale): string {
  if (!reg.ban_start_month || !reg.ban_end_month) return '';
  const start = monthDay(locale, reg.ban_start_month, reg.ban_start_day ?? 1);
  const end = monthDay(locale, reg.ban_end_month, reg.ban_end_day ?? 28);
  return `${start} – ${end}`;
}

function isBanActive(reg: Regulation): boolean {
  if (!reg.ban_start_month || !reg.ban_end_month) return false;
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  const startM = reg.ban_start_month;
  const startD = reg.ban_start_day ?? 1;
  const endM = reg.ban_end_month;
  const endD = reg.ban_end_day ?? 28;

  if (startM === endM) {
    return month === startM && day >= startD && day <= endD;
  }
  if (month === startM) return day >= startD;
  if (month === endM) return day <= endD;
  return month > startM && month < endM;
}

// label is a phrase key, translated at render.
const TYPE_CONFIG: Record<string, { bg: string; border: string; icon: React.ReactNode; label: string }> = {
  seasonal_ban: {
    bg: 'bg-red-50',
    border: 'border-red-500/40',
    icon: <Ban className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />,
    label: 'regulation.type_seasonal_ban',
  },
  size_limit: {
    bg: 'bg-amber-50',
    border: 'border-amber-500/30',
    icon: <Ruler className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />,
    label: 'regulation.type_size_limit',
  },
  protected_species: {
    bg: 'bg-orange-50',
    border: 'border-orange-500/30',
    icon: <ShieldAlert className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />,
    label: 'regulation.type_protected',
  },
  gear_restriction: {
    bg: 'bg-yellow-50',
    border: 'border-yellow-500/30',
    icon: <AlertTriangle className="w-4 h-4 text-yellow-800 shrink-0 mt-0.5" />,
    label: 'regulation.type_gear',
  },
  general: {
    bg: 'bg-teal-50',
    border: 'border-teal-500/30',
    icon: <AlertTriangle className="w-4 h-4 text-teal-800 shrink-0 mt-0.5" />,
    label: 'regulation.type_general',
  },
};

async function getRegulations(slug: string): Promise<Regulation[]> {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('fishing_regulations')
      .select('id,title,regulation_type,description,ban_start_month,ban_start_day,ban_end_month,ban_end_day,ban_scope,min_size_cm,min_weight_kg,authority,legal_ref,source_url')
      .eq('is_active', true)
      .not('verified_on', 'is', null)
      .contains('species_slugs', [slug]);

    if (error) throw error;
    return (data ?? []) as Regulation[];
  } catch {
    return [];
  }
}

export default async function RegulationAlert({ slug }: { slug: string }) {
  const regs = await getRegulations(slug);
  if (regs.length === 0) return null;
  const { t, locale } = await getT();

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-[#15313f] flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-800" />
        {t('regulation.heading')}
      </h2>

      {regs.map((reg) => {
        const cfg = TYPE_CONFIG[reg.regulation_type] ?? TYPE_CONFIG.general;
        const banPeriod = formatBanPeriod(reg, locale);
        const activeBan = isBanActive(reg);

        return (
          <div
            key={reg.id}
            className={`rounded-xl border p-4 ${cfg.bg} ${cfg.border}`}
          >
            <div className="flex items-start gap-3">
              {cfg.icon}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className={`text-xs font-semibold uppercase tracking-wide ${
                    reg.regulation_type === 'seasonal_ban' ? 'text-red-700' :
                    reg.regulation_type === 'size_limit' ? 'text-amber-800' :
                    reg.regulation_type === 'protected_species' ? 'text-orange-700' :
                    'text-yellow-800'
                  }`}>
                    {t(cfg.label)}
                  </span>
                  {activeBan && (
                    <span className="text-xs bg-red-700 text-white px-2 py-0.5 rounded-full font-bold animate-pulse">
                      {t('regulation.active_now')}
                    </span>
                  )}
                  {banPeriod && !activeBan && (
                    <span className="text-xs text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                      {t('regulation.annually', { period: banPeriod })}
                    </span>
                  )}
                </div>

                <p className="text-[#15313f] text-sm font-medium mb-1">{reg.title}</p>

                {/* Key facts */}
                <div className="space-y-1">
                  {banPeriod && (
                    <p className="text-slate-700 text-xs">
                      <span className="text-slate-600">{t('regulation.ban_period')}</span>{' '}
                      <strong>{banPeriod}</strong> — {t('regulation.ban_period_rule')}
                    </p>
                  )}
                  {reg.min_size_cm && (
                    <p className="text-slate-700 text-xs">
                      <span className="text-slate-600">{t('regulation.min_size')}</span>{' '}
                      <strong>{reg.min_size_cm} cm</strong>. {t('regulation.release_shorter')}
                    </p>
                  )}
                  {reg.ban_scope === 'all' && (
                    <p className="text-slate-700 text-xs">
                      <span className="text-slate-600">{t('regulation.scope')}</span>{' '}
                      {t('regulation.scope_all')}
                    </p>
                  )}
                  {reg.legal_ref && (
                    <p className="text-slate-600 text-xs">{t('regulation.authority', { authority: reg.authority ?? '', ref: reg.legal_ref })}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-3">
                  <Link
                    href="/regulations"
                    className="text-xs text-teal-800 hover:text-teal-800 transition-colors"
                  >
                    {t('regulation.all_link')} <span className="inline-block rtl:rotate-180">→</span>
                  </Link>
                  {reg.source_url && (
                    <a
                      href={reg.source_url}
                      target="_blank" rel="noopener noreferrer"
                      
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-700 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {t('regulation.read_source')}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
