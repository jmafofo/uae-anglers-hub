import Link from 'next/link';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { getT } from '@/lib/i18n/server';

export default async function SpeciesNotFound() {
  const { t, dir } = await getT();
  return (
    <div dir={dir} className="min-h-screen flex items-center justify-center px-4 pt-14">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center mx-auto mb-5">
          <BookOpen className="w-8 h-8 text-teal-800" />
        </div>
        <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('spp.notfound_title')}</h1>
        <p className="text-slate-600 text-sm mb-6">
          {t('spp.notfound_text')}
        </p>
        <Link
          href="/species"
          className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold px-5 py-2.5 rounded-md transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          {t('spp.browse_all')}
        </Link>
      </div>
    </div>
  );
}
