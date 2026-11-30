'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { refreshOnline, useOnline } from '@/lib/useOnline';
import type { OnlineMember } from '@/lib/online';

const FIRST = 6;

function Row({ member, online, note }: { member: OnlineMember; online: boolean; note?: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Link href={`/profile/${member.username}`} className="group flex min-w-0 flex-1 items-center gap-3">
        <span className="relative shrink-0">
          <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-teal-100 text-sm font-semibold text-teal-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {member.avatar ? <img src={member.avatar} alt="" className="h-full w-full object-cover" /> : member.name[0]?.toUpperCase()}
          </span>
          {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-600 ring-2 ring-white" aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-[#15313f] group-hover:underline">{member.name}</span>
          <span className="block truncate text-xs text-slate-600">{[member.emirate, note].filter(Boolean).join(' · ') || `@${member.username}`}</span>
        </span>
      </Link>
      {member.canMessage && (
        <Link href={`/community/messages?to=${encodeURIComponent(member.username)}`} aria-label={`Chat with ${member.name}`} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#23675e] px-3.5 text-sm font-semibold text-white hover:bg-[#174e47]">
          <MessageCircle size={15} aria-hidden="true" />Chat
        </Link>
      )}
    </li>
  );
}

export default function OnlineNow({ className = '' }: { className?: string }) {
  const { status, data } = useOnline();
  const [all, setAll] = useState(false);
  const online = all ? data.online : data.online.slice(0, FIRST);
  const recent = all ? data.recent : data.recent.slice(0, Math.max(0, FIRST - online.length));
  const hidden = data.online.length + data.recent.length - online.length - recent.length;
  return (
    <section aria-label="Who is online" className={`rounded-2xl border border-slate-200 bg-white p-5 text-[#15313f] ${className}`}>
      <h2 className="flex items-center gap-2 font-serif text-xl">
        Online now
        {status === 'ready' && data.online.length > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-sans text-xs font-semibold text-emerald-900">{data.online.length}</span>}
      </h2>
      <div aria-live="polite">
        {status === 'loading' && <p className="mt-2 text-sm text-slate-600">Checking…</p>}
        {status === 'signed-out' && <p className="mt-2 text-sm text-slate-600"><Link href="/login?next=/community" className="font-semibold text-teal-800 underline">Sign in</Link> to see which anglers are online and start a chat.</p>}
        {status === 'error' && <p className="mt-2 text-sm text-slate-600">We couldn’t check who is online. <button type="button" onClick={() => void refreshOnline()} className="font-semibold text-teal-800 underline">Try again</button></p>}
        {status === 'ready' && data.online.length === 0 && <p className="mt-2 text-sm text-slate-600">No one else is online right now.{data.recent.length > 0 ? ' Message someone below and they’ll see it when they’re back.' : ' Say hello in the '}{data.recent.length === 0 && <Link href="/lounges" className="font-semibold text-teal-800 underline">lounges</Link>}{data.recent.length === 0 && '.'}</p>}
      </div>
      {online.length > 0 && <ul className="mt-1 divide-y divide-slate-100">{online.map(m => <Row key={m.id} member={m} online />)}</ul>}
      {recent.length > 0 && <><h3 className="mt-4 text-sm font-semibold text-slate-700">Recently active</h3><ul className="divide-y divide-slate-100">{recent.map(m => <Row key={m.id} member={m} online={false} note={m.when === 'today' ? 'Active today' : 'Active this week'} />)}</ul></>}
      {(hidden > 0 || all) && <button type="button" onClick={() => setAll(!all)} className="mt-3 min-h-10 text-sm font-semibold text-teal-800 underline">{all ? 'Show fewer' : `Show ${hidden} more`}</button>}
      {status === 'ready' && <p className="mt-3 text-xs text-slate-600">You can <Link href="/settings" className="underline">appear offline</Link> at any time.</p>}
    </section>
  );
}
