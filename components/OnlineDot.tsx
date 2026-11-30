'use client';

import { useOnline } from '@/lib/useOnline';

/** Shows only when a member is online. Nothing is shown otherwise, so "offline" and "hidden" look the same. */
export default function OnlineDot({ userId, label = false, className = '' }: { userId: string | null; label?: boolean; className?: string }) {
  const { data } = useOnline();
  if (!userId || !data.online.some(m => m.id === userId)) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} title="Online now">
      <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-white" aria-hidden="true" />
      <span className={label ? 'text-xs font-medium text-emerald-800' : 'sr-only'}>Online</span>
    </span>
  );
}
