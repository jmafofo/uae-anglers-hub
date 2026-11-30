'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bot } from 'lucide-react';

export default function AIChatButton() {
  // On phones the full pill covers shop controls, so the shop gets the icon alone.
  const path = usePathname() ?? '';
  const compact = /^\/shop(\/|$)/.test(path);
  // In a chat it would sit on top of the Send button.
  if (/^\/(community\/messages|lounges\/.+)/.test(path)) return null;
  return (
    <Link
      href="/assistant"
      className={`fixed bottom-5 right-5 z-40 flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white ${compact ? 'p-2.5 sm:pl-4 sm:pr-3' : 'pl-4 pr-3 py-2.5'} rounded-full shadow-lg shadow-black/30 transition-all hover:scale-105`}
      aria-label="Chat with AI Assistant"
    >
      <span className={`text-sm font-semibold ${compact ? 'hidden sm:inline' : ''}`}>Fishing assistant</span>
      <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
        <Bot className="w-4 h-4" />
      </div>
    </Link>
  );
}
