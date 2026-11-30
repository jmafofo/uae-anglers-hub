'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Anchor, Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { rememberNext, safeNext } from '@/lib/safe-next';

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

function logStorage(label: string) {
  if (typeof window === 'undefined') return;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.includes('sb-')) keys.push(k);
  }
  console.log(`[login] ${label} localStorage keys:`, keys);
  keys.forEach((k) => {
    const v = localStorage.getItem(k);
    console.log(`[login] ${label} ${k}:`, v ? `${v.slice(0, 50)}...` : null);
  });
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const err = params.get('error');
    const code = params.get('code');
    const token_hash = params.get('token_hash');

    if (err) setError(err);
    if (code || token_hash) {
      const next = safeNext(params.get('next'));
      const p = new URLSearchParams();
      if (code) p.set('code', code);
      if (token_hash) p.set('token_hash', token_hash);
      p.set('next', next);
      router.replace(`/auth/confirm?${p.toString()}`);
    }
  }, [router]);

  const destination = () => safeNext(new URLSearchParams(window.location.search).get('next'));

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push(destination());
    }
  }

  async function signInWithGoogle() {
    setLoading(true);
    setError(null);
    try {
      rememberNext(destination());
      logStorage('before signInWithOAuth');
      const redirectTo = `${window.location.origin}/auth/confirm`;
      console.log('[login] initiating Google OAuth, redirectTo:', redirectTo);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      logStorage('after signInWithOAuth');
      if (error) {
        console.error('[login] signInWithOAuth error:', error.message);
        setError(error.message);
        setLoading(false);
        return;
      }
      console.log('[login] signInWithOAuth result:', { url: data?.url });
      if (data?.url) {
        window.location.href = data.url;
      } else {
        setError('Unable to start Google sign-in. Please try again.');
        setLoading(false);
      }
    } catch (err: any) {
      console.error('[login] signInWithOAuth exception:', err);
      setError(err?.message ?? 'Google sign-in failed. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-14">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Anchor className="w-6 h-6 text-teal-800" />
            <span className="text-[#15313f] font-bold text-lg">UAE Anglers Hub</span>
          </div>
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f]">Welcome back</h1>
          <p className="text-slate-600 text-sm mt-2">Sign in to your account</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-8">
          {error && (
            <div className="mb-6 p-4 rounded-lg text-sm bg-red-500/10 border border-red-500/30 text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none transition-colors text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm text-slate-700">Password</label>
                <Link href="/forgot-password" className="text-xs text-teal-800 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 pr-11 text-[#15313f] placeholder-slate-500 outline-none transition-colors text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg transition-colors text-sm"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-slate-600">or</span>
            </div>
          </div>

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-white hover:bg-gray-100 disabled:bg-gray-300 disabled:cursor-not-allowed text-slate-600 font-semibold py-3 rounded-lg transition-colors text-sm"
          >
            <GoogleIcon className="w-4 h-4" />
            {loading ? 'Redirecting...' : 'Sign in with Google'}
          </button>

          <p className="text-center text-slate-600 text-sm mt-6">
            No account yet?{' '}
            <Link href="/signup" className="text-teal-800 hover:underline">
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
