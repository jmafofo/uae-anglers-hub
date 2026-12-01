import { NextRequest, NextResponse } from 'next/server';
import { isCronRequest } from '@/lib/cron-auth';
import { alertReleases, sendWeekly } from '@/lib/weekly-send';
import { uaeDate, weekStartFor } from '@/lib/weekly-update';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Wednesday: tell support about official fishing releases. Thursday 16:00 to 19:30 UAE: send. */
export async function GET(req: NextRequest) {
  if (!isCronRequest(req.headers.get('authorization'), process.env.CRON_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (process.env.WEEKLY_UPDATES_ENABLED !== 'true') return NextResponse.json({ ok: true, off: true });
  const now = new Date(), day = new Date(uaeDate(now)).getUTCDay();
  try {
    if (day === 3) return NextResponse.json({ ok: true, releases: await alertReleases() });
    if (day !== 4) return NextResponse.json({ ok: true, idle: true });
    // The last hour goes out without a forecast rather than not at all.
    return NextResponse.json({ ok: true, ...(await sendWeekly(weekStartFor(now), now.getUTCHours() >= 15)) });
  } catch (e) {
    console.error('[weekly]', e instanceof Error ? e.message : 'failed');
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
