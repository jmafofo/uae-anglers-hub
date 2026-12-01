import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { DOCUMENTS, EXT, MAX_FILE, fileKind } from '@/lib/charter-portal';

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
  // A document under review or already approved may not be swapped unseen.
  if (!['draft', 'rejected'].includes(op.status)) return NextResponse.json({ error: 'Documents are locked while approved or in review. Email info@uaeangler.com to renew one.' }, { status: 409 });
  const { data: old } = await db.from('charter_operator_documents').select('path').eq('user_id', me).eq('kind', kind).maybeSingle();
  const path = `${me}/${kind}-${crypto.randomUUID()}.${EXT[type]}`;
  const up = await db.storage.from('charter-documents').upload(path, bytes, { contentType: type });
  if (up.error) return NextResponse.json({ error: 'The upload failed. Please try again.' }, { status: 503 });
  const { error: saveError } = await db.from('charter_operator_documents').upsert({ user_id: me, kind, path, expires_on: expires, uploaded_at: new Date().toISOString() }, { onConflict: 'user_id,kind' });
  if (saveError) { await db.storage.from('charter-documents').remove([path]); return NextResponse.json({ error: 'Could not save.' }, { status: 503 }); }
  if (old?.path) await db.storage.from('charter-documents').remove([old.path]);
  return NextResponse.json({ ok: true });
}
