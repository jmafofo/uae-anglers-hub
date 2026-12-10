import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { sendPushNotifications } from '@/lib/push';

export const dynamic = 'force-dynamic';

/** Admins: send a test notification to your own phones and report what each one's push service said. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const db = getSupabaseAdmin();
  const { data: me } = await db.from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  if (!me?.is_admin) return NextResponse.json({ error: 'Admins only' }, { status: 403 });
  const { data: rows } = await db.from('push_tokens').select('expo_push_token,platform').eq('user_id', auth.user.id);
  const list = rows ?? [];
  if (!list.length) return NextResponse.json({ results: [], note: 'No phone is registered for notifications on your account. Open Ocean Sentinel, sign in and allow notifications, then try again.' });
  const tickets = await sendPushNotifications(list.map(r => r.expo_push_token as string), 'Test from UAEAngler', 'Notifications are working on this phone.', { type: 'test' });
  const results = list.map((r, i) => {
    const t = tickets.find(x => x.token === r.expo_push_token)?.ticket;
    return { phone: r.platform === 'ios' ? 'iPhone' : r.platform === 'android' ? 'Android' : (r.platform ?? 'Phone'), n: i + 1, ok: t?.status === 'ok', error: t?.status === 'error' ? (t.details?.error ?? t.message ?? 'Failed') : t ? null : 'No answer from the push service' };
  });
  return NextResponse.json({ results });
}
