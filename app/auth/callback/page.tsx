'use client';
import { useEffect } from 'react';

// The Ocean Sentinel app signs in with Google through Supabase, which returns
// here with the session in the URL. This page hands it straight to the app.
const APP_RETURN = 'com.oceansentinel.app://auth/callback';

export default function AppAuthCallback() {
  const open = () => window.location.replace(`${APP_RETURN}${window.location.search}${window.location.hash}`);
  useEffect(open, []);

  return (
    <main className="coastal-wrap flex min-h-[60vh] flex-col items-center justify-center pt-28 pb-20 text-center">
      <h1 className="coastal-heading">Opening Ocean Sentinel…</h1>
      <p className="mt-4 max-w-md text-slate-600">You’re signed in. If the app doesn’t open by itself, tap the button below.</p>
      <button type="button" onClick={open} className="coastal-button mt-6">Open Ocean Sentinel</button>
    </main>
  );
}
