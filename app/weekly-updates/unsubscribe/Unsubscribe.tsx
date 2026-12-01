'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function Unsubscribe({ token }: { token: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  async function go() {
    setState('busy');
    try { const r = await fetch(`/api/weekly-updates/unsubscribe?u=${encodeURIComponent(token)}`, { method: 'POST' }); setState(r.ok ? 'done' : 'error'); }
    catch { setState('error'); }
  }
  return <main className="mx-auto min-h-[60vh] max-w-xl px-5 pb-16 pt-28 text-[#15313f]">
    <h1 className="font-serif text-4xl">{state === 'done' ? 'You are unsubscribed' : 'Stop the weekly update?'}</h1>
    {state === 'done' ? <p className="mt-4">No more weekly emails. You can turn them back on in <Link href="/settings?tab=notifications" className="text-teal-800 underline">Settings</Link>.</p>
      : !token ? <p className="mt-4">This link is incomplete. Turn the emails off in <Link href="/settings?tab=notifications" className="text-teal-800 underline">Settings</Link>.</p>
      : <><p className="mt-4">This turns off the weekly fishing email only. Your account stays as it is.</p><button type="button" onClick={go} disabled={state === 'busy'} className="coastal-button mt-6">Unsubscribe</button></>}
    {state === 'error' && <p role="alert" className="mt-4 text-red-700">That did not work. Please try again.</p>}
  </main>;
}
