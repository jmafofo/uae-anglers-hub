import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const input = z.object({ token: z.uuid(), yes: z.boolean() });
/** The answer to the one-time invitation. POST only, so a link scanner cannot answer for anyone. */
export async function POST(req: NextRequest) {
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'This link is incomplete.' }, { status: 400 });
  const { error } = await getSupabaseAdmin().rpc('answer_weekly_invite', { p_token: body.data.token, p_yes: body.data.yes });
  if (error) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  return NextResponse.json({ ok: true }); // never says whether a link was real
}
