'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function Choose({ token, want }: { token: string; want: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'yes' | 'no' | 'error'>('idle');
  async function answer(yes: boolean) {
    setState('busy');
    try {
      const r = await fetch('/api/weekly-updates/choose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, yes }) });
      setState(r.ok ? (yes ? 'yes' : 'no') : 'error');
    } catch { setState('error'); }
  }
  const button = (yes: boolean) => <button key={String(yes)} type="button" disabled={state === 'busy'} onClick={() => answer(yes)} className={`coastal-button${yes === want ? '' : ' secondary'}`}>{yes ? 'Yes, send it weekly' : 'No, stop these emails'}</button>;
  return <main className="mx-auto min-h-[60vh] max-w-xl px-5 pb-16 pt-28 text-[#15313f]">
    <h1 className="font-serif text-4xl">{state === 'yes' ? 'You will get the weekly update' : state === 'no' ? 'No more weekly emails' : 'The weekly fishing update'}</h1>
    {state === 'yes' ? <p className="mt-4">Thursday afternoons, at most once a week. Choose your coast in <Link href="/settings?tab=notifications" className="text-teal-800 underline">Settings</Link>.</p>
      : state === 'no' ? <p className="mt-4">We will not send this again. You can change your mind in <Link href="/settings?tab=notifications" className="text-teal-800 underline">Settings</Link>.</p>
      : !token ? <p className="mt-4">This link is incomplete. Choose in <Link href="/settings?tab=notifications" className="text-teal-800 underline">Settings</Link>.</p>
      : <><p className="mt-4">Confirm your choice.</p><div className="mt-6 flex flex-wrap gap-3">{want ? [button(true), button(false)] : [button(false), button(true)]}</div></>}
    {state === 'error' && <p role="alert" className="mt-4 text-red-700">That did not work. Please try again.</p>}
  </main>;
}
