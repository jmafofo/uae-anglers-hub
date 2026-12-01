import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { EXT, MAX_FILE, fileKind } from '@/lib/charter-portal';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const form = await req.formData().catch(() => null), file = form?.get('file'), id = z.uuid().safeParse(form?.get('boatId'));
  if (!(file instanceof File) || !id.success) return NextResponse.json({ error: 'Choose a photo.' }, { status: 400 });
  if (file.size > MAX_FILE) return NextResponse.json({ error: 'The photo must be under 4 MB.' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer()), type = fileKind(bytes);
  if (!type || type === 'application/pdf') return NextResponse.json({ error: 'Use a JPG, PNG or WebP photo.' }, { status: 415 });
  const db = getSupabaseAdmin(), me = auth.user.id;
  const { data: boat, error } = await db.from('charters').select('photo_urls,status').eq('id', id.data).eq('operator_id', me).maybeSingle();
  if (error) return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  if (!boat) return NextResponse.json({ error: 'Boat not found.' }, { status: 404 });
  const photos: string[] = boat.photo_urls ?? [];
  if (photos.length >= 10) return NextResponse.json({ error: 'Up to 10 photos for each boat.' }, { status: 409 });
  const path = `${me}/${id.data}/${crypto.randomUUID()}.${EXT[type]}`;
  const up = await db.storage.from('charter-photos').upload(path, bytes, { contentType: type });
  if (up.error) return NextResponse.json({ error: 'The upload failed. Please try again.' }, { status: 503 });
  const url = db.storage.from('charter-photos').getPublicUrl(path).data.publicUrl;
  // A new picture on a live boat is checked before the public sees it.
  const { error: saveError } = await db.from('charters').update({ photo_urls: [...photos, url], ...(['published', 'paused'].includes(boat.status) ? { status: 'submitted' } : {}) }).eq('id', id.data).eq('operator_id', me);
  if (saveError) { await db.storage.from('charter-photos').remove([path]); return NextResponse.json({ error: 'Could not save.' }, { status: 503 }); }
  return NextResponse.json({ ok: true });
}
