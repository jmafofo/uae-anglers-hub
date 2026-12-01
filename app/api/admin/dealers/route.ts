import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { GOODS, GOODS_LABEL } from '@/lib/dealer-licence';
import { sendDealerLicenceResult } from '@/lib/email';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

async function requireAdmin(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth;
  const { data } = await getSupabaseAdmin().from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  return data?.is_admin ? auth : { ok: false as const, response: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
}
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const db = getSupabaseAdmin();
  const { data: dealers, error } = await db.from('profiles').select('id,username,display_name,shop_name,emirate,verified_retailer,subscription_status').eq('subscription_tier', 'business').order('verified_retailer').limit(500);
  if (error) return NextResponse.json({ error: 'Dealers are unavailable' }, { status: 503 });
  const { data: reviews, error: reviewError } = dealers.length
    ? await db.from('dealer_reviews').select('user_id,verified,licence_number,note,created_at').in('user_id', dealers.map(d => d.id)).order('created_at', { ascending: false })
    : { data: [], error: null };
  if (reviewError) return NextResponse.json({ error: 'Dealers are unavailable' }, { status: 503 });
  const { data: rows, error: licenceError } = await db.from('dealer_licences').select('id,user_id,business_name,licence_no,activities,requested,covered,path,expires_on,status,note,created_at,profiles!dealer_licences_user_id_fkey(display_name,username)').neq('status', 'replaced').order('created_at', { ascending: false }).limit(300);
  if (licenceError) return NextResponse.json({ error: 'Dealers are unavailable' }, { status: 503 });
  // Links to private licences work for five minutes.
  const licences = await Promise.all(rows.map(async ({ path, ...l }) => ({ ...l, url: (await db.storage.from('dealer-documents').createSignedUrl(path, 300)).data?.signedUrl ?? null })));
  return NextResponse.json({ licences, dealers: dealers.map(d => ({ ...d, lastReview: reviews?.find(r => r.user_id === d.id) ?? null })) });
}
const input = z.object({ id: z.uuid(), covered: z.array(z.enum(GOODS)), note: z.string().trim().max(500).default('') });
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
  const b = body.data, db = getSupabaseAdmin();
  const { data, error } = await db.rpc('review_dealer_licence', { p_admin: auth.user.id, p_licence: b.id, p_covered: b.covered, p_note: b.note });
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  const { data: who } = await db.auth.admin.getUserById(data.user_id);
  if (who.user?.email) await sendDealerLicenceResult(who.user.email, data.status === 'approved', b.covered.map(g => GOODS_LABEL[g]).join(', '), b.note).catch(e => console.error('[dealer result]', e instanceof Error ? e.message : 'failed'));
  return NextResponse.json({ ok: true });
}
