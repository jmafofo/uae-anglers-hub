import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { z } from 'zod';
import { DOCUMENTS, EXT, MAX_FILE, fileKind, type DocKind } from '@/lib/charter-portal';
import { sendCharterReviewAlert } from '@/lib/email';

/** Licences and insurance: private files, readable only by the operator's reviewer. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const form = await req.formData().catch(() => null), file = form?.get('file'), kind = String(form?.get('kind') ?? ''), expires = String(form?.get('expires') ?? '');
  if (!(file instanceof File) || !Object.hasOwn(DOCUMENTS, kind)) return NextResponse.json({ error: 'Choose a file.' }, { status: 400 });
  if (file.size > MAX_FILE) return NextResponse.json({ error: 'The file must be under 4 MB.' }, { status: 413 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expires) || Number.isNaN(Date.parse(expires)) || expires < new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10)) return NextResponse.json({ error: 'Enter an expiry date that has not passed.' }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer()), type = fileKind(bytes);
  if (!type || type === 'image/webp') return NextResponse.json({ error: 'Use a PDF, JPG or PNG.' }, { status: 415 });
  const db = getSupabaseAdmin(), me = auth.user.id;
  const { data: op, error } = await db.from('charter_operators').select('status').eq('user_id', me).maybeSingle();
  if (error) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  if (!op) return NextResponse.json({ error: 'Add your business details first.' }, { status: 409 });
  if (op.status === 'suspended') return NextResponse.json({ error: 'Your account is suspended. Email info@uaeangler.com.' }, { status: 403 });
  const boat = kind === 'trade_licence' ? null : String(form?.get('boatId') ?? '');
  if (boat !== null) {
    const { data: owned, error: boatError } = z.uuid().safeParse(boat).success ? await db.from('charters').select('id').eq('id', boat).eq('operator_id', me).maybeSingle() : { data: null, error: null };
    if (boatError) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
    if (!owned) return NextResponse.json({ error: 'Boat not found.' }, { status: 404 });
  }
  const path = `${me}/${kind}-${crypto.randomUUID()}.${EXT[type]}`;
  const up = await db.storage.from('charter-documents').upload(path, bytes, { contentType: type });
  if (up.error) return NextResponse.json({ error: 'The upload failed. Please try again.' }, { status: 503 });
  // A new copy waits for approval. The approved one keeps counting until then.
  const waiting = db.from('charter_operator_documents').select('id,path').eq('user_id', me).eq('kind', kind).eq('status', 'pending');
  const { data: old, error: oldError } = await (boat === null ? waiting.is('charter_id', null) : waiting.eq('charter_id', boat)).maybeSingle();
  const row = { path, expires_on: expires, uploaded_at: new Date().toISOString(), note: null };
  // A replaced copy gets a new id, so a reviewer cannot approve a file they have not seen.
  const cleared = old ? await db.from('charter_operator_documents').delete().eq('id', old.id).eq('status', 'pending') : { error: oldError };
  const saved = oldError || cleared.error ? { data: null, error: oldError ?? cleared.error } : await db.from('charter_operator_documents').insert({ user_id: me, kind, charter_id: boat, ...row }).select('id');
  if (saved.error || !saved.data?.length) { await db.storage.from('charter-documents').remove([path]); return NextResponse.json({ error: 'Could not save. Reload and try again.' }, { status: 409 }); }
  if (old) await db.storage.from('charter-documents').remove([old.path]);
  if (op.status === 'approved') await sendCharterReviewAlert(`New document: ${DOCUMENTS[kind as DocKind]}`).catch(e => console.error('[charter alert]', e instanceof Error ? e.message : 'failed'));
  return NextResponse.json({ ok: true });
}
