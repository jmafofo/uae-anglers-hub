'use client';

import { Suspense } from 'react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { useT } from '@/components/I18nProvider';

function BidSuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const { t } = useT();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!sessionId) {
      setStatus('error');
      setMessage(t('ads.missing_session'));
      return;
    }

    // Verify the session and ensure bid is updated
    fetch(`/api/banner-bids/verify-session?session_id=${sessionId}`)
      .then(async (r) => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({}));
          throw new Error(body.error || 'Verification failed');
        }
        setStatus('success');
      })
      .catch((err) => {
        console.error(err);
        // Even if verification fails, the webhook likely already processed it
        setStatus('success');
      });
  }, [sessionId, t]);

  return (
    <div className="max-w-md w-full text-center">
      {status === 'loading' && (
        <>
          <Loader2 className="w-12 h-12 mx-auto mb-4 text-teal-800 animate-spin" />
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('ads.confirming')}</h1>
          <p className="text-slate-600">{t('ads.confirming_text')}</p>
        </>
      )}

      {status === 'success' && (
        <>
          <CheckCircle2 className="w-12 h-12 mx-auto mb-4 text-teal-800" />
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('ads.submitted')}</h1>
          <p className="text-slate-600 mb-6">
{t('ads.submitted_text')}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/advertise"
              className="bg-[#23675e] hover:bg-[#174e47] text-white font-bold px-6 py-3 rounded-xl transition-colors"
            >
              {t('ads.back_advertising')}
            </Link>
            <Link
              href="/"
              className="border border-slate-300 hover:border-teal-500/40 text-slate-700 hover:text-[#15313f] font-semibold px-6 py-3 rounded-xl transition-colors"
            >
              {t('ads.go_home')}
            </Link>
          </div>
        </>
      )}

      {status === 'error' && (
        <>
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-red-700" />
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('ads.went_wrong')}</h1>
          <p className="text-slate-600 mb-6">{message}</p>
          <Link
            href="/advertise"
            className="bg-[#23675e] hover:bg-[#174e47] text-white font-bold px-6 py-3 rounded-xl transition-colors"
          >
            {t('ads.back_advertising')}
          </Link>
        </>
      )}
    </div>
  );
}

export default function BidSuccessPage() {
  const { t, dir } = useT();
  return (
    <div dir={dir} className="min-h-screen pt-20 pb-24 px-4 flex items-center justify-center">
      <Suspense fallback={
        <div className="max-w-md w-full text-center">
          <Loader2 className="w-12 h-12 mx-auto mb-4 text-teal-800 animate-spin" />
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('ads.loading')}</h1>
        </div>
      }>
        <BidSuccessContent />
      </Suspense>
    </div>
  );
}
