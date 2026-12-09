import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const input = z.object({ reason: z.string().trim().min(10).max(2000) });
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  const { id } = await params;
  const body = input.safeParse(await req.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !body.success) return NextResponse.json({ error: 'Describe the problem in at least 10 characters.' }, { status: 400 });
  const { error } = await getSupabaseAdmin().rpc('open_commerce_dispute', { p_order: id, p_buyer: auth.user.id, p_reason: body.data.reason });
  if (error) return NextResponse.json({ error: 'A problem can only be reported once, while the payment is still held.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
