'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Microsoft Clarity: heatmaps, session recordings and frustration signals
 * (rage clicks, dead clicks, quick backs), to find where visitors get stuck.
 *
 * - Never runs on /admin.
 * - Typed text is masked by Clarity itself; pages with private content
 *   (messages, orders, bookings, settings...) are masked whole by <MainContent>.
 */
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || 'zu4x7f2w4h';

const NOT_RECORDED = [/^\/admin(\/|$)/];
const MASKED = [
  /^\/community\/messages/, /^\/lounges/, /^\/assistant/, /^\/settings/, /^\/dashboard/,
  /^\/orders/, /^\/charter-bookings/, /^\/operator/, /^\/notifications/, /^\/clubs\/[^/]+\/settings/,
];

export const isMaskedPath = (path: string) => MASKED.some((r) => r.test(path));

type ClarityFn = (...args: unknown[]) => void;

export default function Clarity() {
  const path = usePathname() ?? '/';
  const off = NOT_RECORDED.some((r) => r.test(path));
  const stopped = useRef(false);

  useEffect(() => {
    const clarity = (window as unknown as { clarity?: ClarityFn }).clarity;
    if (!clarity) return;
    if (off && !stopped.current) { clarity('stop'); stopped.current = true; }
    if (!off && stopped.current) { clarity('start'); stopped.current = false; }
  }, [off]);

  // Not loaded when a visit starts on an admin page; next/script runs the loader only once per visit.
  if (!CLARITY_ID || off) return null;

  return (
    <Script id="ms-clarity" strategy="afterInteractive">
      {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");`}
    </Script>
  );
}

/** The page's <main>, hidden from recordings on private pages. */
export function MainContent({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '/';
  return (
    <main id="main-content" data-clarity-mask={isMaskedPath(path) ? 'True' : undefined}>
      {children}
    </main>
  );
}
