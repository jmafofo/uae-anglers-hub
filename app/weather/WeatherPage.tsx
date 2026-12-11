'use client';

import { useState } from 'react';
import { Cloud, Wind, Waves, Sun, Moon, ShieldAlert } from 'lucide-react';
import { EMIRATES } from '@/lib/emirates';
import Link from 'next/link';
import PageHero from '@/components/PageHero';
import WeatherWidget from '@/components/WeatherWidget';
import { useT } from '@/components/I18nProvider';

/** Puts React nodes where a translated sentence has {name} placeholders, so bold words can move with the grammar. */
function rich(text: string, parts: Record<string, React.ReactNode>) {
  return text.split(/\{(\w+)\}/).map((piece, i) => (i % 2 ? <span key={i}>{parts[piece] ?? piece}</span> : piece));
}

export default function WeatherPage() {
  const [selected, setSelected] = useState(EMIRATES[0]);
  const { t, dir } = useT();
  const strong = (key: string) => <strong className="text-[#15313f]">{t(key)}</strong>;
  const item = (key: string) => <li><strong className="text-slate-700">{t(`${key}_title`)}</strong> {t(`${key}_text`)}</li>;

  return (
    <div dir={dir} className="min-h-screen pb-16">
      <PageHero
        eyebrow={t('weather.eyebrow')}
        title={t('weather.title')}
        intro={t('weather.intro')}
        photo={{ src: '/strips/uaq-coastline.jpg', alt: t('weather.photo_alt'), caption: 'Umm Al Quwain' }}
      >
        <Link href="/weekly-updates" className="font-medium text-teal-800 underline">{t('weather.weekly_link')}</Link>
      </PageHero>
      <div className="mx-auto max-w-3xl px-4 pt-10">
        {/* Emirate selector */}
        <div className="flex flex-wrap gap-2 mb-8">
          {EMIRATES.map((em) => (
            <button
              key={em.slug}
              onClick={() => setSelected(em)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                selected.slug === em.slug
                  ? 'bg-[#23675e] border-teal-700 text-white'
                  : 'border-slate-300 text-slate-600 hover:border-teal-500/40 hover:text-[#15313f]'
              }`}
            >
              {em.name}
            </button>
          ))}
        </div>

        {/* Selected emirate label */}
        <h2 className="text-lg font-semibold text-[#15313f] mb-4">{selected.name}</h2>

        {/* Weather widget */}
        <WeatherWidget emirate={selected} />

        {/* Fishing tips based on conditions */}
        <div className="mt-6 p-5 rounded-xl bg-teal-500/5 border border-teal-500/20">
          <h3 className="font-semibold text-[#15313f] mb-2">{t('weather.windows_title')}</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            {rich(t('weather.windows_text'), { before: strong('weather.windows_before'), after: strong('weather.windows_after') })}
          </p>
        </div>

        {/* Educational content about UAE fishing weather */}
        <div className="mt-12 space-y-8">
          <section>
            <h2 className="text-xl font-bold text-[#15313f] mb-3">{t('weather.understanding_title')}</h2>
            <p className="text-slate-600 text-sm leading-relaxed">{t('weather.understanding_text')}</p>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <Sun className="w-4 h-4 text-amber-800" />
                <h3 className="font-semibold text-[#15313f]">{t('weather.seasons_title')}</h3>
              </div>
              <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                {item('weather.season_dubai')}
                {item('weather.season_sharjah')}
                {item('weather.season_rak')}
                {item('weather.season_fujairah')}
              </ul>
            </div>

            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <Wind className="w-4 h-4 text-teal-800" />
                <h3 className="font-semibold text-[#15313f]">{t('weather.style_title')}</h3>
              </div>
              <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                {item('weather.style_shore')}
                {item('weather.style_boat')}
                {item('weather.style_current')}
              </ul>
            </div>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <Moon className="w-4 h-4 text-teal-800" />
                <h3 className="font-semibold text-[#15313f]">{t('weather.solunar_title')}</h3>
              </div>
              <p className="text-slate-600 text-sm leading-relaxed">{t('weather.solunar_text')}</p>
            </div>

            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <ShieldAlert className="w-4 h-4 text-red-700" />
                <h3 className="font-semibold text-[#15313f]">{t('weather.safety_title')}</h3>
              </div>
              <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                <li>{t('weather.safety_1')}</li>
                <li>{t('weather.safety_2')}</li>
                <li>{t('weather.safety_3')}</li>
                <li>{t('weather.safety_4')}</li>
              </ul>
            </div>
          </section>

          <section className="p-5 rounded-xl bg-teal-500/5 border border-teal-500/20">
            <div className="flex items-center gap-2 mb-3">
              <Waves className="w-4 h-4 text-teal-800" />
              <h3 className="font-semibold text-[#15313f]">{t('weather.checklist_title')}</h3>
            </div>
            <p className="text-slate-600 text-sm leading-relaxed">{t('weather.checklist_text')}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
