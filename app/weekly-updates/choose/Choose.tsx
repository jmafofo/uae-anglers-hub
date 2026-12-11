'use client';
import { rich } from '@/lib/i18n/rich';
import { useT } from '@/components/I18nProvider';
import { useState } from 'react';
import Link from 'next/link';

const settingsLink = (c: string) => <Link href="/settings?tab=notifications" className="text-teal-800 underline">{c}</Link>;

export default function Choose({ token, want }: { token: string; want: boolean }) {
  const { t, dir } = useT();
  const [state, setState] = useState<'idle' | 'busy' | 'yes' | 'no' | 'error'>('idle');
  async function answer(yes: boolean) {
    setState('busy');
    try {
      const r = await fetch('/api/weekly-updates/choose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, yes }) });
      setState(r.ok ? (yes ? 'yes' : 'no') : 'error');
    } catch { setState('error'); }
  }
  const button = (yes: boolean) => <button key={String(yes)} type="button" disabled={state === 'busy'} onClick={() => answer(yes)} className={`coastal-button${yes === want ? '' : ' secondary'}`}>{yes ? t('weekly.yes_send') : t('weekly.no_stop')}</button>;
  return <main dir={dir} className="mx-auto min-h-[60vh] max-w-xl px-5 pb-16 pt-28 text-[#15313f]">
    <h1 className="font-serif text-4xl">{state === 'yes' ? t('weekly.will_get') : state === 'no' ? t('weekly.no_more') : t('weekly.the_update')}</h1>
    {state === 'yes' ? <p className="mt-4">{rich(t('weekly.yes_text'), { link: settingsLink })}</p>
      : state === 'no' ? <p className="mt-4">{rich(t('weekly.no_text'), { link: settingsLink })}</p>
      : !token ? <p className="mt-4">{rich(t('weekly.incomplete_choose'), { link: settingsLink })}</p>
      : <><p className="mt-4">{t('weekly.confirm')}</p><div className="mt-6 flex flex-wrap gap-3">{want ? [button(true), button(false)] : [button(false), button(true)]}</div></>}
    {state === 'error' && <p role="alert" className="mt-4 text-red-700">{t('weekly.failed')}</p>}
  </main>;
}
