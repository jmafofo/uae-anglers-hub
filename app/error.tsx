'use client';

import { useEffect } from 'react';
import { useT } from '@/components/I18nProvider';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t, dir } = useT();
  useEffect(() => {
    console.error('[ErrorBoundary]', error);
  }, [error]);

  return (
    <div dir={dir} className="min-h-screen flex items-center justify-center px-4 pt-14">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-5">
          <span className="text-red-700 text-2xl">!</span>
        </div>
        <h2 className="text-xl font-bold text-[#15313f] mb-2">{t('err.title')}</h2>
        <p className="text-slate-600 text-sm mb-6">
          {t('err.text')}
        </p>
        <button
          onClick={reset}
          className="bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold px-5 py-2.5 rounded-md transition-colors"
        >
          {t('err.retry')}
        </button>
      </div>
    </div>
  );
}
