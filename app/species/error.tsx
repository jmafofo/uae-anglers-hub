'use client';

import { useEffect } from 'react';
import { useT } from '@/components/I18nProvider';

export default function SpeciesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t, dir } = useT();
  useEffect(() => {
    console.error('[SpeciesError]', error);
  }, [error]);

  return (
    <div dir={dir} className="min-h-screen flex items-center justify-center px-4 pt-14">
      <div className="text-center max-w-md">
        <h2 className="text-xl font-bold text-[#15313f] mb-2">{t('spp.error_title')}</h2>
        <p className="text-slate-600 text-sm mb-6">
          {t('spp.error_text')}
        </p>
        <button
          onClick={reset}
          className="bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold px-5 py-2.5 rounded-md transition-colors"
        >
          {t('spp.try_again')}
        </button>
      </div>
    </div>
  );
}
