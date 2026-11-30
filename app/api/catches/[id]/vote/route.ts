import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const input = z.object({ liked: z.boolean() });
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  if (!auth.user.email_confirmed_at) return NextResponse.json({ error: 'Confirm your email address to vote.' }, { status: 403 });
  const { id } = await params;
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success || !z.uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid vote' }, { status: 400 });
  const { data, error } = await getSupabaseAdmin().rpc('set_catch_like', { p_catch: id, p_user: auth.user.id, p_liked: body.data.liked });
  if (error) return NextResponse.json({ error: /own catch|not found|closed/.test(error.message) ? error.message : 'Your vote could not be saved.' }, { status: 409 });
  return NextResponse.json({ likes: data });
}
