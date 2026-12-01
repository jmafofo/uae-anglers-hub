import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { EXT, MAX_FILE, fileKind } from '@/lib/charter-portal';
import { licenceInput } from '@/lib/dealer-licence';
import { sendDealerLicenceAlert } from '@/lib/email';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const { data, error } = await getSupabaseAdmin().from('dealer_licences').select('id,business_name,licence_no,activities,requested,covered,expires_on,status,note').eq('user_id', auth.user.id).neq('status', 'replaced').order('created_at', { ascending: false }).limit(20);
  return error ? fail('Your licence could not be loaded.', 503) : NextResponse.json({ licences: data });
}
/** A dealer's trade licence, with the goods they want to show. The file is private. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  if (!auth.user.email_confirmed_at) return fail('Confirm your email address first.', 403);
  const form = await req.formData().catch(() => null), file = form?.get('file');
  if (!(file instanceof File) || !form) return fail('Choose your trade licence.', 400);
  const p = licenceInput.safeParse({ businessName: form.get('businessName'), licenceNo: form.get('licenceNo'), activities: form.get('activities'), goods: form.getAll('goods'), declared: form.get('declared'), expires: form.get('expires') });
  if (!p.success) return fail('Fill in every field, choose your goods and tick the declaration.', 400);
  const v = p.data;
  if (v.expires < new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10)) return fail('This licence has expired.', 400);
  if (file.size > MAX_FILE) return fail('The file must be under 4 MB.', 413);
  const bytes = new Uint8Array(await file.arrayBuffer()), type = fileKind(bytes);
  if (!type || type === 'image/webp') return fail('Use a PDF, JPG or PNG.', 415);
  const db = getSupabaseAdmin(), me = auth.user.id, path = `${me}/${crypto.randomUUID()}.${EXT[type]}`;
  const up = await db.storage.from('dealer-documents').upload(path, bytes, { contentType: type });
  if (up.error) return fail('The upload failed. Please try again.', 503);
  // A replaced copy gets a new id, so a reviewer cannot approve a file they have not seen.
  const { data: old, error: oldError } = await db.from('dealer_licences').delete().eq('user_id', me).eq('status', 'pending').select('path');
  const { error } = oldError ? { error: oldError } : await db.from('dealer_licences').insert({ user_id: me, business_name: v.businessName, licence_no: v.licenceNo, activities: v.activities, requested: v.goods, path, expires_on: v.expires });
  if (error) { await db.storage.from('dealer-documents').remove([path]); return fail('Could not save. Please try again.', 503); }
  if (old?.length) await db.storage.from('dealer-documents').remove(old.map(o => o.path));
  await sendDealerLicenceAlert(v.businessName).catch(e => console.error('[dealer alert]', e instanceof Error ? e.message : 'failed'));
  return NextResponse.json({ ok: true });
}
