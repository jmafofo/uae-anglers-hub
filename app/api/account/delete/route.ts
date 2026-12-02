/**
 * POST /api/account/delete — the signed-in member deletes their own account.
 * Used by Ocean Sentinel (Apple guideline 5.1.1(v)) and the website.
 *
 * The account is removed at once. If records the business must keep stop
 * that (orders, bookings or payments), the request is recorded, the member is
 * told, and it appears in Admin > Issues to finish by hand.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  let body: { confirm?: unknown } = {};
  try { body = await req.json(); } catch { /* checked below */ }
  if (body.confirm !== 'DELETE') return NextResponse.json({ error: 'Send { "confirm": "DELETE" } to delete your account.' }, { status: 400 });

  const db = getSupabaseAdmin();
  const { data: me } = await db.from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  if (me?.is_admin) return NextResponse.json({ error: 'Admin accounts cannot be deleted from here.' }, { status: 403 });

  const { error } = await db.auth.admin.deleteUser(auth.user.id);
  if (!error) {
    await db.from('account_deletion_requests').delete().eq('user_id', auth.user.id);
    return NextResponse.json({ deleted: true });
  }
  console.error('[account delete]', error.message);
  const { error: saveError } = await db.from('account_deletion_requests').upsert({
    user_id: auth.user.id, email: auth.user.email ?? null, status: 'pending', last_error: error.message.slice(0, 500), requested_at: new Date().toISOString(),
  });
  if (saveError) {
    console.error('[account delete] request not saved', saveError.message);
    return NextResponse.json({ error: 'Your account could not be deleted. Please email info@uaeangler.com.' }, { status: 500 });
  }
  return NextResponse.json({ deleted: false, pending: true, message: 'We have your request. Because your account has orders or bookings we must keep records of, we will finish deleting it within 30 days and email you.' }, { status: 202 });
}
