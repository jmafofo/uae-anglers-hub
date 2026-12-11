'use client';
import { useT } from '@/components/I18nProvider';

import { useOnline } from '@/lib/useOnline';

/** Shows only when a member is online. Nothing is shown otherwise, so "offline" and "hidden" look the same. */
export default function OnlineDot({ userId, label = false, className = '' }: { userId: string | null; label?: boolean; className?: string }) {
  const { data } = useOnline();
  const { t } = useT();
  if (!userId || !data.online.some(m => m.id === userId)) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} title={t('online.now')}>
      <span className="h-2.5 w-2.5 rounded-full bg-[#23675e] ring-2 ring-white" aria-hidden="true" />
      <span className={label ? 'text-xs font-medium text-teal-800' : 'sr-only'}>{t('online.label')}</span>
    </span>
  );
}
