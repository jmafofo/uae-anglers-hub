import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { notifyBooking } from '@/lib/charter-notify';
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
  const { data: operators, error } = await db.from('charter_operators').select('user_id,business_name,contact_name,phone,trade_licence_no,status,review_note,submitted_at').neq('status', 'draft').order('submitted_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  const ids = operators.map(o => o.user_id);
  const [docs, boats] = ids.length ? await Promise.all([
    db.from('charter_operator_documents').select('id,user_id,kind,charter_id,status,note,path,expires_on').in('user_id', ids).neq('status', 'replaced'),
    db.from('charters').select('id,slug,name,location,emirate,description,status,operator_id,photo_urls,deposit_percent').in('operator_id', ids),
  ]) : [{ data: [], error: null }, { data: [], error: null }];
  const { data: reviews, error: reviewError } = await db.from('charter_reviews').select('id,charter_id,rating,body,hidden,created_at').order('created_at', { ascending: false }).limit(50);
  const { data: reports, error: reportError } = await db.from('charter_reports').select('id,body,outcome,note,created_at,charter_bookings(ref,boat_name,trip_name,starts_at,deposit_fils)').order('outcome', { nullsFirst: true }).order('created_at', { ascending: false }).limit(50);
  if (reportError) return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  if (reviewError) return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  if (docs.error || boats.error) return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  // Links to private documents work for five minutes.
  const signed = await Promise.all(docs.data.map(async d => ({ id: d.id, user_id: d.user_id, kind: d.kind, charter_id: d.charter_id, status: d.status, note: d.note, expires_on: d.expires_on, url: (await db.storage.from('charter-documents').createSignedUrl(d.path, 300)).data?.signedUrl ?? null })));
  return NextResponse.json({ reviews, reports, operators: operators.map(o => ({ ...o, documents: signed.filter(d => d.user_id === o.user_id), boats: boats.data.filter(x => x.operator_id === o.user_id) })) });
}
const input = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('operator'), id: z.uuid(), status: z.enum(['approved', 'rejected', 'suspended']), note: z.string().trim().max(500).default('') }),
  z.object({ kind: z.literal('document'), id: z.uuid(), status: z.enum(['approved', 'rejected']), note: z.string().trim().max(500).default('') }),
  z.object({ kind: z.literal('report'), id: z.uuid(), status: z.enum(['full', 'half', 'none']), note: z.string().trim().max(1000).default('') }),
  z.object({ kind: z.literal('review'), id: z.uuid(), status: z.enum(['hidden', 'shown']), note: z.string().default('') }),
  z.object({ kind: z.literal('boat'), id: z.uuid(), status: z.enum(['published', 'rejected']), note: z.string().trim().max(500).default('') }),
]).refine(v => v.status !== 'rejected' || v.note.length >= 5, 'Say what needs to change.');
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Invalid' }, { status: 400 });
  const b = body.data, db = getSupabaseAdmin();
  if (b.kind === 'operator') {
    const { error } = await db.rpc('review_charter_operator', { p_user: b.id, p_admin: auth.user.id, p_status: b.status, p_note: b.note });
    return error ? NextResponse.json({ error: error.message }, { status: 409 }) : NextResponse.json({ ok: true });
  }
  // Taking down a live boat uses 'rejected', so the operator cannot put it straight back.
  if (b.kind === 'document') {
    const { error } = await db.rpc('review_charter_document', { p_admin: auth.user.id, p_document: b.id, p_approve: b.status === 'approved', p_note: b.note });
    return error ? NextResponse.json({ error: error.message }, { status: 409 }) : NextResponse.json({ ok: true });
  }
  if (b.kind === 'report') {
    const { data, error } = await db.rpc('decide_charter_report', { p_admin: auth.user.id, p_report: b.id, p_outcome: b.status, p_note: b.note });
    if (error) return NextResponse.json({ error: error.message }, { status: 409 });
    for (const to of ['guest', 'operator'] as const) await notifyBooking(data, to, 'A decision on the reported trip');
    return NextResponse.json({ ok: true });
  }
  if (b.kind === 'review') {
    const { error } = await db.from('charter_reviews').update({ hidden: b.status === 'hidden' }).eq('id', b.id);
    return error ? NextResponse.json({ error: 'Could not save.' }, { status: 503 }) : NextResponse.json({ ok: true });
  }
  const from = b.status === 'rejected' ? ['submitted', 'published', 'paused'] : ['submitted'];
  const { data, error } = await db.from('charters').update({ status: b.status, review_note: b.note || null }).eq('id', b.id).not('operator_id', 'is', null).in('status', from).select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  return data.length ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'This boat is no longer waiting for review.' }, { status: 409 });
}
