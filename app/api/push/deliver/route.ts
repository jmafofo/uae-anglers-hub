/**
 * POST /api/push/deliver
 *
 * Internal webhook called by the database trigger (via pg_net)
 * whenever a notification row is inserted.
 *
 * Expects:
 *   Header: X-Push-Webhook-Secret  (must match PUSH_WEBHOOK_SECRET env var)
 *   Body:   { userId: string, title: string, body?: string, data?: object }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { sendPushNotifications } from '@/lib/push';
import { localizeNotification } from '@/lib/notification-text';

export async function POST(req: NextRequest) {
  // Verify webhook secret
  const secret = req.headers.get('x-push-webhook-secret');
  if (!secret || secret !== process.env.PUSH_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: {
    userId?: string;
    title?: string;
    body?: string;
    data?: object;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { userId, title, body: pushBody, data } = body;
  if (!userId || !title) {
    return NextResponse.json(
      { error: 'userId and title are required' },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdmin();

  const { data: rows, error } = await admin
    .from('push_tokens')
    .select('expo_push_token, language')
    .eq('user_id', userId);

  if (error) {
    console.error('[push/deliver] DB error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }

  if (!rows || rows.length === 0) {
    return NextResponse.json({ success: true, sent: 0 });
  }

  // The app icon shows how many notifications are unread (this one included).
  const { count: unread } = await admin
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  // Each phone gets the alert in the language its app is set to.
  const type = typeof (data as { type?: unknown } | undefined)?.type === 'string' ? (data as { type: string }).type : '';
  const byLanguage = new Map<string, string[]>();
  for (const r of rows) {
    const lang = r.language ?? 'en';
    byLanguage.set(lang, [...(byLanguage.get(lang) ?? []), r.expo_push_token]);
  }
  for (const [lang, tokens] of byLanguage) {
    const text = await localizeNotification({ type, title, body: pushBody ?? '' }, lang);
    await sendPushNotifications(tokens, text.title, text.body ?? '', data, Math.max(1, unread ?? 1));
  }

  return NextResponse.json({ success: true, sent: rows.length });
}
