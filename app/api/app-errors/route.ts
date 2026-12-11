/**
 * POST /api/app-errors  { message, stack?, screen?, fatal?, platform?, version?, update? }
 * The Ocean Sentinel app sends the error that closed it, on its next launch.
 * Written to the server log only ("[app-crash]"): no database, no personal
 * details beyond whether the sender was signed in. 20 reports per IP an hour.
 */
import { NextRequest, NextResponse } from 'next/server';

const hits = new Map<string, { n: number; reset: number }>();
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined);

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now(), h = hits.get(ip);
  if (h && h.reset > now && h.n >= 20) return NextResponse.json({ ok: false }, { status: 429 });
  hits.set(ip, h && h.reset > now ? { n: h.n + 1, reset: h.reset } : { n: 1, reset: now + 3600000 });

  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const message = str(b.message, 500);
  if (!message) return NextResponse.json({ ok: false }, { status: 400 });
  console.error('[app-crash]', JSON.stringify({
    message, stack: str(b.stack, 2000), screen: str(b.screen, 60), fatal: b.fatal === true,
    platform: str(b.platform, 20), version: str(b.version, 20), update: str(b.update, 60),
    at: str(b.at, 30), signedIn: /^Bearer /.test(req.headers.get('authorization') ?? ''),
  }));
  return NextResponse.json({ ok: true });
}
