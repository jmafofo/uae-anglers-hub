import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

async function requireAdmin(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth;
  const { data } = await getSupabaseAdmin().from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  return data?.is_admin ? auth : { ok: false as const, response: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
}
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const { data, error } = await getSupabaseAdmin().from('commerce_orders')
    .select('id,order_number,title,kind,status,hold_status,frozen,total_fils,commission_fils,paid_at,carrier,tracking_number,carrier_delivered_at,release_at,last_payout_error,commerce_disputes(id,source,reason,status,created_at)')
    .in('hold_status', ['held', 'releasing', 'refunding']).order('frozen', { ascending: false }).order('paid_at').limit(200);
  if (error) return NextResponse.json({ error: 'Orders are unavailable' }, { status: 503 });
  return NextResponse.json({ orders: data });
}
const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('carrier_delivered'), orderId: z.uuid(), deliveredAt: z.iso.datetime({ offset: true }) }),
  z.object({ action: z.literal('decide'), orderId: z.uuid(), decision: z.enum(['release', 'refund']), note: z.string().trim().min(3).max(2000) }),
]);
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'Check the details and give a reason.' }, { status: 400 });
  const b = body.data, db = getSupabaseAdmin();
  const { error } = b.action === 'decide'
    ? await db.rpc('decide_commerce_order', { p_order: b.orderId, p_admin: auth.user.id, p_decision: b.decision, p_note: b.note })
    : await db.rpc('record_carrier_delivery', { p_order: b.orderId, p_admin: auth.user.id, p_at: b.deliveredAt });
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  return NextResponse.json({ ok: true });
}
