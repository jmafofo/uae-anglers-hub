'use client';
import { useEffect } from 'react';
import { useT } from '@/components/I18nProvider';

// The Ocean Sentinel app signs in with Google through Supabase, which returns
// here with the session in the URL. This page hands it straight to the app.
const APP_RETURN = 'com.oceansentinel.app://auth/callback';

export default function AppAuthCallback() {
  const { t, dir } = useT();
  const open = () => window.location.replace(`${APP_RETURN}${window.location.search}${window.location.hash}`);
  useEffect(open, []);

  return (
    <main dir={dir} className="coastal-wrap flex min-h-[60vh] flex-col items-center justify-center pt-28 pb-20 text-center">
      <h1 className="coastal-heading">{t('auth2.opening_app')}</h1>
      <p className="mt-4 max-w-md text-slate-600">{t('auth2.signed_in_tap')}</p>
      <button type="button" onClick={open} className="coastal-button mt-6">{t('auth2.open_app')}</button>
    </main>
  );
}
