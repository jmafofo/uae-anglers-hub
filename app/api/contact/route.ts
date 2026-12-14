import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { sendContactMessage } from '@/lib/email';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/** Messages one connection may send in an hour. */
const PER_HOUR = 5;

const SUBJECTS = new Set([
  'General enquiry',
  'Support',
  'Partnership / advertising',
  'Press / media',
  'Other',
]);

function readString(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const data = body as Record<string, unknown>;
  const name = readString(data.name, 120);
  const email = readString(data.email, 180).toLowerCase();
  const subject = readString(data.subject, 80);
  const message = readString(data.message, 4000);

  if (name.length < 2) {
    return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  if (!SUBJECTS.has(subject)) {
    return NextResponse.json({ error: 'Please choose a valid subject.' }, { status: 400 });
  }

  if (message.length < 20) {
    return NextResponse.json({ error: 'Please include a message of at least 20 characters.' }, { status: 400 });
  }

  // A field people never see; bots fill it in. Pretend it worked.
  if (readString(data.website, 200)) return NextResponse.json({ ok: true });

  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  const ipHash = ip ? createHash('sha256').update(`contact:${ip}`).digest('hex').slice(0, 32) : null;

  // Keep the message first, so it reaches the admin list even if the email fails.
  let saved: string | null = null;
  try {
    const db = getSupabaseAdmin();
    if (ipHash) {
      const { count } = await db.from('contact_messages').select('id', { count: 'exact', head: true })
        .eq('ip_hash', ipHash).gte('created_at', new Date(Date.now() - 3600000).toISOString());
      if ((count ?? 0) >= PER_HOUR) return NextResponse.json({ error: 'too_many', code: 'too_many' }, { status: 429 });
    }
    const { data: row, error } = await db.from('contact_messages')
      .insert({ name, email, subject, message, ip_hash: ipHash }).select('id').single();
    if (error) throw new Error(error.message);
    saved = row.id;
  } catch (e) {
    console.error('[contact] save', e instanceof Error ? e.message : e);
  }

  try {
    await sendContactMessage({ name, email, subject, message });
    if (saved) await getSupabaseAdmin().from('contact_messages').update({ emailed_at: new Date().toISOString() }).eq('id', saved);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[contact] email', e instanceof Error ? e.message : e);
    // Saved: an admin will see it at /admin/issues, so the sender is done.
    if (saved) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: 'send_failed', code: 'send_failed' }, { status: 500 });
  }
}
