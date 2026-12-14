'use client';
import { rich } from '@/lib/i18n/rich';
import { useT } from '@/components/I18nProvider';

import { useState } from 'react';
import Link from 'next/link';
import { MessageCircle, UserPlus } from 'lucide-react';
import { refreshOnline, useOnline } from '@/lib/useOnline';
import type { OnlineMember } from '@/lib/online';

const FIRST = 6;

function Row({ member, online, note }: { member: OnlineMember; online: boolean; note?: string }) {
  const { t } = useT();
  // A picture that will not load (removed, or blocked) shows the initial instead.
  const [broken, setBroken] = useState(false);
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Link href={`/profile/${member.username}`} className="group flex min-w-0 flex-1 items-center gap-3">
        <span className="relative shrink-0">
          <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-teal-100 text-sm font-semibold text-teal-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {member.avatar && !broken ? <img src={member.avatar} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-full w-full object-cover" /> : member.name[0]?.toUpperCase()}
          </span>
          {online && <span className="absolute bottom-0 end-0 h-3 w-3 rounded-full bg-[#23675e] ring-2 ring-white" aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-[#15313f] group-hover:underline">{member.name}</span>
          <span className="block truncate text-xs text-slate-600">{[member.emirate, note].filter(Boolean).join(' · ') || `@${member.username}`}</span>
        </span>
      </Link>
      {member.canMessage ? (
        <Link href={`/community/messages?to=${encodeURIComponent(member.username)}`} aria-label={t('online.chat_with', { name: member.name })} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#23675e] px-3.5 text-sm font-semibold text-white hover:bg-[#174e47]">
          <MessageCircle size={15} aria-hidden="true" />{t('online.chat')}
        </Link>
      ) : (
        <Link href={`/community/messages?to=${encodeURIComponent(member.username)}`} aria-label={t('conn.connect_with', { name: member.name })} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#23675e] px-3.5 text-sm font-semibold text-[#23675e] hover:bg-teal-50">
          <UserPlus size={15} aria-hidden="true" />{t('conn.connect')}
        </Link>
      )}
    </li>
  );
}

export default function OnlineNow({ className = '' }: { className?: string }) {
  const { status, data } = useOnline();
  const { t } = useT();
  const [all, setAll] = useState(false);
  const online = all ? data.online : data.online.slice(0, FIRST);
  const recent = all ? data.recent : data.recent.slice(0, Math.max(0, FIRST - online.length));
  const hidden = data.online.length + data.recent.length - online.length - recent.length;
  return (
    <section aria-label={t('online.who')} className={`rounded-2xl border border-slate-200 bg-white p-5 text-[#15313f] ${className}`}>
      <h2 className="flex items-center gap-2 font-serif text-xl">
        {t('online.now')}
        {status === 'ready' && data.online.length > 0 && <span className="rounded-full bg-teal-100 px-2 py-0.5 font-sans text-xs font-semibold text-teal-800">{data.online.length}</span>}
      </h2>
      <div aria-live="polite">
        {status === 'loading' && <p className="mt-2 text-sm text-slate-600">{t('online.checking')}</p>}
        {status === 'signed-out' && <p className="mt-2 text-sm text-slate-600">{rich(t('online.signin_text'), { link: c => <Link href="/login?next=/community" className="font-semibold text-teal-800 underline">{c}</Link> })}</p>}
        {status === 'error' && <p className="mt-2 text-sm text-slate-600">{t('online.check_failed')} <button type="button" onClick={() => void refreshOnline()} className="font-semibold text-teal-800 underline">{t('spots.try_again')}</button></p>}
        {status === 'ready' && data.online.length === 0 && <p className="mt-2 text-sm text-slate-600">{data.recent.length > 0 ? t('online.none_recent') : rich(t('online.none_lounges'), { link: c => <Link href="/lounges" className="font-semibold text-teal-800 underline">{c}</Link> })}</p>}
      </div>
      {online.length > 0 && <ul className="mt-1 divide-y divide-slate-100">{online.map(m => <Row key={m.id} member={m} online />)}</ul>}
      {recent.length > 0 && <><h3 className="mt-4 text-sm font-semibold text-slate-700">{t('online.recent')}</h3><ul className="divide-y divide-slate-100">{recent.map(m => <Row key={m.id} member={m} online={false} note={m.when === 'today' ? t('online.active_today') : t('online.active_week')} />)}</ul></>}
      {(hidden > 0 || all) && <button type="button" onClick={() => setAll(!all)} className="mt-3 min-h-10 text-sm font-semibold text-teal-800 underline">{all ? t('online.show_fewer') : t('online.show_more', { n: hidden })}</button>}
      {status === 'ready' && <p className="mt-3 text-xs text-slate-600">{rich(t('online.appear_offline_text'), { link: c => <Link href="/settings" className="underline">{c}</Link> })}</p>}
    </section>
  );
}
