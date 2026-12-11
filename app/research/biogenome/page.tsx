import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Dna, Globe, BookOpen } from 'lucide-react';
import { uniqueBy } from '@/lib/discovery';
import { getSupabase } from '@/lib/supabase';
import BiogenomeClient, { type BiogenomeEntry } from './BiogenomeClient';
import { getT } from '@/lib/i18n/server';
import { rich } from '@/lib/i18n/rich';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Earth Biogenome Project — UAE Marine Species',
  description:
    'Explore genome sequencing status for UAE marine fish species under the Earth Biogenome Project. Phylogenetic trees, species distribution heatmaps, and a searchable sequencing database.',
};

async function getEntries(): Promise<BiogenomeEntry[]> {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('biogenome_entries')
      .select('*')
      .order('taxon_class', { ascending: true })
      .order('taxon_order', { ascending: true })
      .order('taxon_family', { ascending: true })
      .order('scientific_name', { ascending: true });

    if (error) throw error;
    return uniqueBy((data ?? []) as BiogenomeEntry[], e => e.accession || e.scientific_name);
  } catch {
    return [];
  }
}

export default async function BiogenomePage() {
  const entries = await getEntries();
  const { t, dir } = await getT();

  return (
    <div dir={dir} className="min-h-screen">
      {/* Hero */}
      <section
        className="relative pt-28 pb-16 px-4"
        style={{
          background:
            '#f1f6f5',
        }}
      >

        <div className="relative z-10 max-w-4xl mx-auto">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-slate-600 text-sm mb-6">
            <Link href="/research" className="hover:text-teal-800 transition-colors">{t('bio.crumb_research')}</Link>
            <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            <span className="text-slate-700">{t('research2.ebp_badge')}</span>
          </div>

          <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/30 rounded-full px-4 py-1.5 text-teal-800 text-sm mb-6">
            <Dna className="w-4 h-4" />
            {t('bio.badge')}
          </div>

          <h1 className="text-4xl sm:text-5xl font-serif tracking-tight text-[#15313f] mb-4">
            {t('bio.title_1')}
            <br />
            <span className="text-transparent bg-clip-text" style={{ backgroundImage: 'linear-gradient(135deg, #4338ca, #0f766e)' }}>
              {t('bio.title_2')}
            </span>
          </h1>

          <p className="text-slate-600 text-lg max-w-2xl mb-8 leading-relaxed">
            {rich(t('bio.intro'), {
              link: c => <a href="https://www.earthbiogenome.org/" target="_blank" rel="noopener noreferrer" className="text-teal-800 hover:text-teal-800 underline underline-offset-2">{c}</a>,
            })}
          </p>

          {/* EBP context */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                icon: <Globe className="w-5 h-5 text-teal-800" />,
                title: t('bio.goal_title'),
                desc: t('bio.goal_text'),
              },
              {
                icon: <Dna className="w-5 h-5 text-teal-800" />,
                title: t('bio.genomes_title'),
                desc: t('bio.genomes_text', { n: entries.filter((e) => e.assembly_level !== 'Not sequenced').length, total: entries.length }),
              },
              {
                icon: <BookOpen className="w-5 h-5 text-sky-700" />,
                title: t('bio.partners_title'),
                desc: t('bio.partners_text'),
              },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="p-4 rounded-xl bg-white border border-slate-200">
                <div className="mb-2">{icon}</div>
                <h3 className="text-[#15313f] font-semibold text-sm mb-1">{title}</h3>
                <p className="text-slate-600 text-xs leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main content */}
      <div className="max-w-6xl mx-auto px-4 pb-20 pt-10">
        {entries.length === 0 ? (
          <div className="text-center py-20">
            <Dna className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-600 text-lg">{t('bio.empty')}</p>
            <p className="text-slate-600 text-sm mt-2">
{t('bio.empty_text')}
            </p>
            <Link
              href="/research"
              className="inline-flex items-center gap-2 mt-6 text-teal-800 hover:text-teal-800 text-sm"
            >
              <ChevronRight className="w-4 h-4 rotate-180 rtl:rotate-0" />
              {t('bio.back_research')}
            </Link>
          </div>
        ) : (
          <BiogenomeClient entries={entries} />
        )}
      </div>
    </div>
  );
}
