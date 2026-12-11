'use client';
import { useState, useSyncExternalStore } from 'react';
import { Check, Link2, MessageCircle, Share2 } from 'lucide-react';
import { whatsappLink } from '@/lib/share-vote';
import { useT } from '@/components/I18nProvider';

const noop = () => () => {};
const canShare = () => typeof navigator.share === 'function';
const btn = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:border-teal-700 hover:text-teal-900';

/** WhatsApp first (how UAE anglers share), then the phone's own share sheet, then copy link. */
export default function ShareLinks({ text, url, label, className = '' }: { text: string; url: string; label?: string; className?: string }) {
  const { t } = useT();
  label ??= t('share.label');
  const [status, setStatus] = useState<'' | 'copied' | 'failed'>('');
  const native = useSyncExternalStore(noop, canShare, () => false);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setStatus('copied'); } catch { setStatus('failed'); }
    setTimeout(() => setStatus(''), 4000);
  }
  async function share() {
    try { await navigator.share({ title: text, text, url }); } catch { /* closed by the person sharing */ }
  }
  return <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-2 ${className}`}>
    <span className="w-full text-sm font-semibold text-slate-900">{label}</span>
    <a href={whatsappLink(text, url)} target="_blank" rel="noopener noreferrer" className={btn}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>
    {native && <button type="button" onClick={share} className={btn}><Share2 size={16} aria-hidden="true" />{t('share.more_apps')}</button>}
    <button type="button" onClick={copy} className={btn}>{status === 'copied' ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}{status === 'copied' ? t('share.copied') : t('share.copy_link')}</button>
    <span role="status" className={status === 'failed' ? 'w-full break-all text-sm text-slate-700' : 'sr-only'}>{status === 'copied' ? t('share.link_copied') : status === 'failed' ? t('share.copy_this', { url }) : ''}</span>
  </div>;
}
