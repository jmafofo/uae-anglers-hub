'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { getSupabase } from '@/lib/supabase';

// Remembered on this browser so a Premium member does not see the ad flash on the next page.
const KEY = 'os-premium';
const noSubscribe = () => () => {};
const rememberedPremium = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/**
 * Hides its children (sponsor ads) for signed-in Ocean Sentinel Premium members.
 * Spot pages are cached for everyone, so the check runs in the browser.
 */
export default function HideForPremium({ children }: { children: ReactNode }) {
  const remembered = useSyncExternalStore(noSubscribe, rememberedPremium, () => false);
  const [premium, setPremium] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const sb = getSupabase();
      const { data: { session } } = await sb.auth.getSession();
      let on = false;
      if (session?.user) {
        const { data } = await sb.from('profiles').select('ocean_sentinel_premium').eq('id', session.user.id).maybeSingle();
        on = Boolean(data?.ocean_sentinel_premium);
      }
      if (!alive) return;
      setPremium(on);
      try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* private mode */ }
    })().catch(() => {});
    return () => { alive = false; };
  }, []);
  return (premium ?? remembered) ? null : <>{children}</>;
}
