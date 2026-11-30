/** Where to go after signing in. Only a path on this site; anything else becomes the home page. */
export function safeNext(raw: string | null | undefined): string {
  // Browsers treat "\" as "/" and drop control characters, so "/\evil.com" would leave the site.
  if (!raw || raw.length > 500 || !raw.startsWith('/') || /[\\\u0000-\u001f\u007f]/.test(raw)) return '/';
  try {
    const url = new URL(raw, 'https://site.invalid');
    if (url.origin !== 'https://site.invalid' || url.pathname.startsWith('//')) return '/';
    if (/^\/(login|signup|auth\/confirm|api)(\/|$)/.test(url.pathname)) return '/'; // never loop back into signing in
    return url.pathname + url.search + url.hash;
  } catch { return '/'; }
}

// Google sign-in leaves the site and its return address must match an allowlist exactly,
// so the destination waits in this tab instead of in the address.
const KEY = 'uaeangler_next';
export function rememberNext(next: string) {
  try { if (next === '/') sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, next); } catch { /* storage blocked: go home */ }
}
export function takeNext(): string {
  try { const v = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); return safeNext(v); } catch { return '/'; }
}
