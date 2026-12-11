'use client';

import { useState, useEffect } from 'react';
import AuthShell from '@/components/AuthShell';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, CheckCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

export default function ResetPasswordPage() {
  const { t, dir } = useT();
  const router = useRouter();
  // The link itself is bad (not the password): offer a new link and block the form.
  const [linkExpired, setLinkExpired] = useState(false);
  const [password,  setPassword]  = useState('');
  const [confirm,   setConfirm]   = useState('');
  const [showPass,  setShowPass]  = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [done,      setDone]      = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [exchanging, setExchanging] = useState(true);

  // Exchange the code from the URL for an active session
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const searchParams = new URLSearchParams(window.location.search);
    const code = searchParams.get('code');
    if (!code) {
      setError(t('auth.reset_link_invalid'));
      setLinkExpired(true);
      setExchanging(false);
      return;
    }

    supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) {
        setError(t('auth.reset_link_expired'));
        setLinkExpired(true);
      }
      setExchanging(false);
    });
    // Runs once: the reset code can only be exchanged one time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function validatePassword(pw: string): string | null {
    if (pw.length < 8) return t('auth.pw_too_short');
    const hasNumber = /\d/.test(pw);
    const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pw);
    if (!hasNumber && !hasSpecial) {
      return t('auth.pw_needs_number');
    }
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const pwError = validatePassword(password);
    if (pwError) {
      setError(pwError);
      return;
    }
    if (password !== confirm) {
      setError(t('auth.pw_mismatch'));
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setError(error.message);
    } else {
      setDone(true);
      setTimeout(() => router.push('/'), 2500);
    }
  }

  if (exchanging) {
    return (
      <div dir={dir} className="min-h-screen flex items-center justify-center">
        <div className="text-slate-600 text-sm">{t('auth.verifying_link')}</div>
      </div>
    );
  }

  if (done) {
    return (
      <div dir={dir} className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-8 h-8 text-teal-800" />
          </div>
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('auth.pw_updated')}</h1>
          <p className="text-slate-600 text-sm">{t('auth.redirecting_home')}</p>
        </div>
      </div>
    );
  }

  return (
    <AuthShell title={t('auth.reset_title')} intro={t('auth.reset_intro')}>
        <div>
          {error && (
            <div className="mb-6 p-4 rounded-lg text-sm bg-red-500/10 border border-red-500/30 text-red-700">
              {error}
              {linkExpired && (
                <span>
                  {' '}<a href="/forgot-password" className="underline font-medium">{t('auth.request_new_link')} <span aria-hidden className="inline-block rtl:rotate-180">→</span></a>
                </span>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm text-slate-700 mb-1.5">{t('auth.new_password')}</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  dir="ltr"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.pw_min_placeholder')}
                  className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 pe-11 text-[#15313f] placeholder-slate-500 outline-none transition-colors text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  aria-label={showPass ? t('auth.hide_password') : t('auth.show_password')}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-700"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm text-slate-700 mb-1.5">{t('auth.confirm_password')}</label>
              <input
                type={showPass ? 'text' : 'password'}
                dir="ltr"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder={t('auth.confirm_placeholder')}
                className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none transition-colors text-sm"
              />
            </div>

            {password.length > 0 && (
              <div className="flex gap-1.5">
                {[...Array(4)].map((_, i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      password.length >= [8, 12, 16, 20][i]
                        ? ['bg-red-500', 'bg-orange-400', 'bg-yellow-400', 'bg-[#23675e]'][i]
                        : 'bg-slate-100'
                    }`}
                  />
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !password || !confirm || linkExpired}
              className="w-full bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg transition-colors text-sm"
            >
              {loading ? t('auth.updating') : t('auth.update_password')}
            </button>
          </form>
        </div>
    </AuthShell>
  );
}
