import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Fish, Map, BarChart3, Waves, Thermometer, Users, Smartphone, Dna, BookOpen } from 'lucide-react';
import { fishSpecies } from '@/lib/species';
import { fishingSpots } from '@/lib/spots';
import { getT } from '@/lib/i18n/server';
import { rich } from '@/lib/i18n/rich';

export const metadata: Metadata = {
  title: 'Citizen Science Marine Research',
  description:
    'How UAEAngler catch data supports MOCCAE marine genomics research, species distribution mapping, and the UAE 2030 fisheries sustainability targets.',
  alternates: {
    canonical: 'https://uaeangler.com/research',
  },
};

export default async function ResearchPage() {
  const { t, dir } = await getT();
  const b = (c: string) => <strong className="text-[#15313f]">{c}</strong>;
  const speciesCount = fishSpecies.length;
  const spotsCount = fishingSpots.length;

  return (
    <div dir={dir} className="min-h-screen">
      {/* Hero */}
      <section
        className="relative pt-28 pb-20 px-4"
        style={{
          background:
            '#f1f6f5',
        }}
      >
        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/30 rounded-full px-4 py-1.5 text-teal-800 text-sm mb-6">
            <BarChart3 className="w-4 h-4" />
            {t('research2.badge')}
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif tracking-tight text-[#15313f] mb-5">
            {t('research2.title_1')}
            <br />
            <span className="text-teal-800">{t('research2.title_2')}</span>
          </h1>
          <p className="text-slate-600 text-lg max-w-xl mx-auto mb-8">
{t('research2.intro')}
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-7 py-3.5 rounded-xl font-bold transition-colors"
          >
            {t('research2.join')}
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
          </Link>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 pb-16 space-y-20">
        {/* Every Catch Tells a Story */}
        <section>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <h2 className="text-3xl font-bold text-[#15313f] mb-4">{t('research2.story_title')}</h2>
              <div className="space-y-4 text-slate-600 leading-relaxed">
                <p>
{t('research2.story_1')}
                </p>
                <p>
{t('research2.story_2')}
                </p>
                <p>
{t('research2.story_3')}
                </p>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-4">
              {[
                { value: `${spotsCount}`, label: t('research2.stat_spots'), icon: Map },
                { value: `${speciesCount}`, label: t('research2.stat_species'), icon: BookOpen },
                { value: t('research2.stat_daily'), label: t('research2.stat_records'), icon: BarChart3 },
                { value: '7', label: t('research2.stat_emirates'), icon: Waves },
              ].map(({ value, label, icon: Icon }) => (
                <div
                  key={label}
                  className="p-5 rounded-2xl bg-white border border-slate-200 text-center"
                >
                  <Icon className="w-5 h-5 text-teal-800 mx-auto mb-2" />
                  <p className="text-2xl font-extrabold text-[#15313f]">{value}</p>
                  <p className="text-slate-600 text-xs mt-1">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How Your Data Helps */}
        <section>
          <h2 className="text-3xl font-bold text-[#15313f] mb-3 text-center">{t('research2.helps_title')}</h2>
          <p className="text-slate-600 text-center mb-10 max-w-xl mx-auto">
{t('research2.helps_intro')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {[
              {
                icon: Map,
                title: t('research2.map_title'),
                desc: t('research2.map_text'),
                color: 'text-teal-800 bg-teal-500/10 border-teal-500/20',
              },
              {
                icon: BarChart3,
                title: t('research2.health_title'),
                desc: t('research2.health_text'),
                color: 'text-teal-800 bg-teal-500/10 border-teal-500/20',
              },
              {
                icon: Waves,
                title: t('research2.migration_title'),
                desc: t('research2.migration_text'),
                color: 'text-teal-800 bg-teal-500/10 border-teal-500/20',
              },
              {
                icon: Thermometer,
                title: t('research2.climate_title'),
                desc: t('research2.climate_text'),
                color: 'text-orange-700 bg-orange-500/10 border-orange-500/20',
              },
            ].map(({ icon: Icon, title, desc, color }) => (
              <div key={title} className="p-6 rounded-2xl bg-white border border-slate-200">
                <div className={`w-10 h-10 rounded-full border flex items-center justify-center mb-4 ${color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-[#15313f] mb-2">{title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Research Partnership */}
        <section className="p-8 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-50 border border-teal-500/20">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/30 rounded-full px-3 py-1 text-teal-800 text-xs mb-5">
              <Users className="w-3.5 h-3.5" />
              {t('research2.vision_badge')}
            </div>
            <h2 className="text-2xl font-bold text-[#15313f] mb-4">{t('research2.vision_title')}</h2>
            <div className="space-y-4 text-slate-700 leading-relaxed">
              <p>
{t('research2.vision_1')}
              </p>
              <p>
{rich(t('research2.vision_2'), { b })}
              </p>
              <p>
{rich(t('research2.vision_3'), { b })}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-4 text-sm">
              {[
                t('research2.tag_sampling'),
                t('research2.tag_data'),
                t('research2.tag_2030'),
                t('research2.tag_genomics'),
              ].map((tag) => (
                <span key={tag} className="bg-teal-500/10 border border-teal-500/20 text-teal-800 px-3 py-1 rounded-full text-xs">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Earth Biogenome Project */}
        <section className="p-8 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-50 border border-teal-500/20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/30 rounded-full px-3 py-1 text-teal-800 text-xs mb-4">
                <Dna className="w-3.5 h-3.5" />
                {t('research2.ebp_badge')}
              </div>
              <h2 className="text-3xl font-bold text-[#15313f] mb-4">{t('research2.ebp_title')}</h2>
              <p className="text-slate-600 leading-relaxed mb-4">
{t('research2.ebp_1')}
              </p>
              <p className="text-slate-600 leading-relaxed mb-6">
{t('research2.ebp_2')}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/research/biogenome"
                  className="inline-flex items-center gap-2 bg-teal-800 hover:bg-teal-800 text-white px-5 py-2.5 rounded-lg font-semibold text-sm transition-colors"
                >
                  <Dna className="w-4 h-4" />
                  {t('research2.ebp_open')}
                </Link>
                <Link
                  href="/species"
                  className="inline-flex items-center gap-2 border border-teal-500/40 text-teal-800 hover:border-teal-400 px-5 py-2.5 rounded-lg font-medium text-sm transition-colors"
                >
                  {t('research2.browse_species')}
                  <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                </Link>
              </div>
            </div>

            {/* Visual placeholder */}
            <div className="hidden lg:block relative h-48">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-50 border border-teal-500/20 flex items-center justify-center">
                <div className="text-center">
                  <Dna className="w-12 h-12 text-teal-800 mx-auto mb-3" />
                  <div className="flex items-center justify-center gap-2 flex-wrap px-4">
                    {[t('research2.level_chromosome'), t('research2.level_scaffold'), t('research2.level_contig'), t('research2.level_pending')].map((label, i) => (
                      <span
                        key={label}
                        className="text-xs px-2.5 py-1 rounded-full border"
                        style={{
                          borderColor: ['rgba(0,212,170,0.4)', 'rgba(56,189,248,0.4)', 'rgba(251,191,36,0.4)', 'rgba(100,116,139,0.4)'][i],
                          color: ['#115e59', '#075985', '#92400e', '#475569'][i],
                          backgroundColor: ['rgba(0,212,170,0.08)', 'rgba(56,189,248,0.08)', 'rgba(251,191,36,0.08)', 'rgba(100,116,139,0.08)'][i],
                        }}
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                  <p className="text-slate-600 text-xs mt-3">{t('research2.ebp_tools')}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Ocean Sentinel */}
        <section>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/30 rounded-full px-3 py-1 text-teal-800 text-xs mb-4">
                <Smartphone className="w-3.5 h-3.5" />
                {t('research2.app_badge')}
              </div>
              <h2 className="text-3xl font-bold text-[#15313f] mb-4">{t('research2.app_title')}</h2>
              <p className="text-slate-600 leading-relaxed mb-4">
{t('research2.app_1')}
              </p>
              <p className="text-slate-600 leading-relaxed mb-6">
{t('research2.app_2')}
              </p>
              <Link
                href="/ocean-sentinel"
                className="inline-flex items-center gap-2 border border-teal-500/40 text-teal-800 hover:border-teal-700 hover:text-teal-800 px-5 py-2.5 rounded-lg font-medium text-sm transition-colors"
              >
                {t('research2.app_link')}
                <ChevronRight className="w-4 h-4 rtl:rotate-180" />
              </Link>
            </div>
            <div className="relative">
              <div className="w-48 mx-auto aspect-[9/19] rounded-3xl bg-gradient-to-b from-teal-50 to-teal-50 border border-teal-500/30 flex flex-col items-center justify-center gap-3 p-4">
                <div className="w-full h-24 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-teal-800 opacity-60" />
                </div>
                <div className="w-full space-y-1.5">
                  <div className="h-3 bg-slate-100 rounded-full" />
                  <div className="h-2 bg-white rounded-full w-3/4" />
                  <div className="h-2 bg-white rounded-full w-1/2" />
                </div>
                <div className="w-full h-8 rounded-lg bg-teal-500/30 flex items-center justify-center">
                  <span className="text-teal-800 text-xs font-medium">{t('research2.app_identify')}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="text-center py-10 border-t border-slate-200">
          <h2 className="text-3xl font-bold text-[#15313f] mb-3">{t('research2.join')}</h2>
          <p className="text-slate-600 mb-8 max-w-lg mx-auto">
{t('research2.cta_text')}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/species"
              className="inline-flex items-center gap-2 border border-slate-300 hover:border-teal-700 text-[#15313f] px-6 py-3 rounded-lg font-semibold transition-colors text-sm"
            >
              <BookOpen className="w-4 h-4" />
              {t('research2.browse_species')}
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-6 py-3 rounded-lg font-semibold transition-colors text-sm"
            >
              {t('research2.cta_signup')}
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
