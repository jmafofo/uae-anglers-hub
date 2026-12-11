'use client';
import { rich } from '@/lib/i18n/rich';
import { useT } from '@/components/I18nProvider';
import { useState } from 'react';
import Link from 'next/link';

const settingsLink = (c: string) => <Link href="/settings?tab=notifications" className="text-teal-800 underline">{c}</Link>;

export default function Unsubscribe({ token }: { token: string }) {
  const { t, dir } = useT();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  async function go() {
    setState('busy');
    try { const r = await fetch(`/api/weekly-updates/unsubscribe?u=${encodeURIComponent(token)}`, { method: 'POST' }); setState(r.ok ? 'done' : 'error'); }
    catch { setState('error'); }
  }
  return <main dir={dir} className="mx-auto min-h-[60vh] max-w-xl px-5 pb-16 pt-28 text-[#15313f]">
    <h1 className="font-serif text-4xl">{state === 'done' ? t('weekly.unsubscribed') : t('weekly.stop_q')}</h1>
    {state === 'done' ? <p className="mt-4">{rich(t('weekly.unsub_text'), { link: settingsLink })}</p>
      : !token ? <p className="mt-4">{rich(t('weekly.incomplete_off'), { link: settingsLink })}</p>
      : <><p className="mt-4">{t('weekly.unsub_explain')}</p><button type="button" onClick={go} disabled={state === 'busy'} className="coastal-button mt-6">{t('weekly.unsubscribe')}</button></>}
    {state === 'error' && <p role="alert" className="mt-4 text-red-700">{t('weekly.failed')}</p>}
  </main>;
}
