'use client';
import { useState, useSyncExternalStore } from 'react';
import { Check, Link2, MessageCircle, Share2 } from 'lucide-react';
import { shareMessage, type ShareKind } from '@/lib/share-vote';

const noop = () => () => {};
const canShare = () => typeof navigator.share === 'function';
const btn = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:border-teal-700 hover:text-teal-900';

export default function ShareVote({ kind, id, name, by, mine = false }: { kind: ShareKind; id: string; name: string; by: string; mine?: boolean }) {
  const [status, setStatus] = useState<'' | 'copied' | 'failed'>('');
  const native = useSyncExternalStore(noop, canShare, () => false);
  const { url, text, whatsapp } = shareMessage(kind, id, name, by, mine);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setStatus('copied'); } catch { setStatus('failed'); }
    setTimeout(() => setStatus(''), 4000);
  }
  async function share() {
    try { await navigator.share({ title: text, text, url }); } catch { /* closed by the person sharing */ }
  }
  return <div role="group" aria-label={`Share ${name}`} className="flex flex-wrap items-center gap-2">
    <span className="w-full text-sm font-semibold text-slate-900">{mine ? `Vote for my ${kind}` : 'Share'}</span>
    <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={btn}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>
    {native && <button type="button" onClick={share} className={btn}><Share2 size={16} aria-hidden="true" />More apps</button>}
    <button type="button" onClick={copy} className={btn}>{status === 'copied' ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}{status === 'copied' ? 'Copied' : 'Copy link'}</button>
    <span role="status" className={status === 'failed' ? 'w-full break-all text-sm text-slate-700' : 'sr-only'}>{status === 'copied' ? 'Link copied' : status === 'failed' ? `Copy this link: ${url}` : ''}</span>
  </div>;
}
