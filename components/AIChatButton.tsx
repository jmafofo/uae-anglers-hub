'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { useT } from '@/components/I18nProvider';

export default function AIChatButton() {
  const path = usePathname() ?? '';
  const { t, dir } = useT();
  // In a chat it would sit on top of the Send button.
  if (/^\/(community\/messages|lounges\/.+|login|signup|assistant)/.test(path)) return null;
  return (
    <Link
      href="/assistant"
      dir={dir}
      className="fixed bottom-5 end-5 z-40 flex items-center gap-2.5 rounded-full bg-[#15313f] p-3 text-white shadow-lg shadow-black/20 transition-colors hover:bg-[#23675e] sm:px-5"
      aria-label={t('chat.ask_aria')}
    >
      <span className="hidden text-sm font-semibold sm:inline">{t('chat.button')}</span>
      <MessageCircle className="h-5 w-5" strokeWidth={1.6} />
    </Link>
  );
}
