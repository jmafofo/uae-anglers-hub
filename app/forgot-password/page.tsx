'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { Mail, ArrowLeft, CheckCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

export default function ForgotPasswordPage() {
  const { t, dir } = useT();
  const [email, setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent]     = useState(false);
  const [error, setError]   = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
  }

  if (sent) {
    return (
      <div dir={dir} className="min-h-screen flex items-center justify-center px-4 pt-14">
        <div className="w-full max-w-md text-center">
          <div className="w-16 h-16 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-8 h-8 text-teal-800" />
          </div>
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-3">{t('auth.check_inbox')}</h1>
          <p className="text-slate-600 text-sm leading-relaxed mb-8">
            {(() => { const [before, after] = t('auth.reset_sent_body').split('{email}'); return <>{before}<span dir="ltr" className="text-[#15313f] font-medium">{email}</span>{after}</>; })()}
          </p>
          <p className="text-slate-600 text-xs mb-6">
            {(() => { const [before, after] = t('auth.not_received').split('{retry}'); return <>{before}<button
              onClick={() => setSent(false)}
              className="text-teal-800 hover:underline"
            >
              {t('auth.try_again')}
            </button>{after}</>; })()}
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#15313f] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('auth.back_to_sign_in')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AuthShell title={t('auth.forgot_title')} intro={t('auth.forgot_intro')}>
        <div>
          {error && (
            <div className="mb-6 p-4 rounded-lg text-sm bg-red-500/10 border border-red-500/30 text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm text-slate-700 mb-1.5">{t('auth.email_address')}</label>
              <div className="relative" dir="ltr">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg pl-10 pr-4 py-3 text-[#15313f] placeholder-slate-500 outline-none transition-colors text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email}
              className="w-full bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg transition-colors text-sm"
            >
              {loading ? t('auth.sending') : t('auth.send_reset_link')}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#15313f] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('auth.back_to_sign_in')}
            </Link>
          </div>
        </div>
    </AuthShell>
  );
}
