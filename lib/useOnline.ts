'use client';

import { useSyncExternalStore } from 'react';
import { getAuthHeaders } from './supabase';
import type { OnlineData } from './online';

export type OnlineState = { status: 'loading' | 'signed-out' | 'error' | 'ready'; data: OnlineData };
const EMPTY: OnlineState = { status: 'loading', data: { online: [], recent: [] } };
const EVERY = 60_000;

// One shared poll however many dots and lists are on the page.
let state = EMPTY;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function set(next: OnlineState) { state = next; listeners.forEach(l => l()); }

export async function refreshOnline() {
  try {
    const headers = await getAuthHeaders();
    if (!headers.Authorization) return set({ ...EMPTY, status: 'signed-out' });
    const r = await fetch('/api/online', { headers });
    if (r.status === 401) return set({ ...EMPTY, status: 'signed-out' });
    if (!r.ok) throw new Error();
    set({ status: 'ready', data: await r.json() });
  } catch {
    // Keep nothing stale on screen: an old list would claim people are online.
    set({ ...EMPTY, status: 'error' });
  }
}
const onVisible = () => { if (document.visibilityState === 'visible') void refreshOnline(); };

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    void refreshOnline();
    timer = setInterval(onVisible, EVERY);
    document.addEventListener('visibilitychange', onVisible);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
      document.removeEventListener('visibilitychange', onVisible);
      state = EMPTY;
    }
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}
