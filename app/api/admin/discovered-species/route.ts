/**
 * Discovered species, for admins:
 *   GET                                   → { species: [...] } newest first
 *   PATCH  { id, name, scientific_name, family, status, description }
 *   POST   { action: 'translate', id }     → translates name + description again
 *   POST   multipart { action: 'photo', id, file } → replaces the photo (re-encoded, no EXIF)
 *   DELETE { id }                          → removes the species; its reports stay
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { stripMetadata } from '@/lib/field-data-db';
import { translateDiscovered } from '@/lib/field-data-translate';

const COLS = 'id,slug,name,scientific_name,family,status,description,photo_url,first_seen_at,first_report_id,emirate,translations,created_at';

async function requireAdmin(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth;
  const { data } = await getSupabaseAdmin().from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  return data?.is_admin ? auth : { ok: false as const, response: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
}

const edit = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2).max(120),
  scientific_name: z.string().trim().min(3).max(120),
  family: z.string().trim().max(80).nullable().optional(),
  status: z.enum(['native', 'introduced', 'invasive']),
  description: z.string().trim().max(2000).nullable().optional(),
});
const idOnly = z.object({ id: z.uuid() });

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const { data, error } = await getSupabaseAdmin().from('discovered_species').select(COLS).order('first_seen_at', { ascending: false }).limit(500);
  if (error) return NextResponse.json({ error: 'Could not load.' }, { status: 503 });
  return NextResponse.json({ species: data ?? [] });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const parsed = edit.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
  const { id, ...b } = parsed.data;
  const { data, error } = await getSupabaseAdmin().from('discovered_species')
    .update({ name: b.name, scientific_name: b.scientific_name, family: b.family || null, status: b.status, description: b.description || null })
    .eq('id', id).select(COLS).maybeSingle();
  if (error) return NextResponse.json({ error: /duplicate|unique/i.test(error.message) ? 'Another species already has this scientific name.' : 'Could not save.' }, { status: error.code === '23505' ? 409 : 503 });
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ species: data });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const db = getSupabaseAdmin();

  if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
    const form = await req.formData().catch(() => null);
    const id = idOnly.safeParse({ id: form?.get('id') });
    const file = form?.get('file');
    if (form?.get('action') !== 'photo' || !id.success || !(file instanceof File)) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8_000_000) return NextResponse.json({ error: 'Use a JPEG, PNG or WebP photo up to 8 MB.' }, { status: 400 });
    let clean: Buffer;
    try { clean = await stripMetadata(new Uint8Array(await file.arrayBuffer()), file.type); }
    catch { return NextResponse.json({ error: 'That file could not be read as a photo.' }, { status: 400 }); }
    const path = `discovered/${crypto.randomUUID()}.jpg`;
    const up = await db.storage.from('catches').upload(path, clean, { contentType: 'image/jpeg' });
    if (up.error) return NextResponse.json({ error: 'Could not upload.' }, { status: 503 });
    const url = db.storage.from('catches').getPublicUrl(path).data.publicUrl;
    const { data, error } = await db.from('discovered_species').update({ photo_url: url }).eq('id', id.data.id).select(COLS).maybeSingle();
    if (error || !data) return NextResponse.json({ error: 'Could not save.' }, { status: error ? 503 : 404 });
    return NextResponse.json({ species: data });
  }

  const body = await req.json().catch(() => null);
  const id = idOnly.safeParse(body);
  if (body?.action !== 'translate' || !id.success) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
  const { data: row } = await db.from('discovered_species').select('name,scientific_name,family,description').eq('id', id.data.id).maybeSingle();
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!row.description) return NextResponse.json({ error: 'Write an English description first.' }, { status: 400 });
  const translations = await translateDiscovered(row);
  const count = Object.keys(translations).length;
  if (!count) return NextResponse.json({ error: 'Translation did not come back. Try again in a minute.' }, { status: 502 });
  const { data, error } = await db.from('discovered_species').update({ translations }).eq('id', id.data.id).select(COLS).maybeSingle();
  if (error || !data) return NextResponse.json({ error: 'Could not save.' }, { status: 503 });
  return NextResponse.json({ species: data, languages: count });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const id = idOnly.safeParse(await req.json().catch(() => null));
  if (!id.success) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
  const { data, error } = await getSupabaseAdmin().from('discovered_species').delete().eq('id', id.data.id).select('id').maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not remove.' }, { status: 503 });
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
