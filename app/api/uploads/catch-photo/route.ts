/**
 * POST /api/uploads/catch-photo  (Bearer token or site sign-in)
 *   multipart/form-data: file (JPG, PNG or WebP, up to 8 MB)
 *   → 201 { url }  — pass it as photo_url to POST /api/catches.
 * The photo is re-encoded without location or camera details; the catch keeps
 * its own coordinates, which are never shown publicly.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { fileKind } from '@/lib/charter-portal';
import { stripMetadata } from '@/lib/field-data-db';

export const runtime = 'nodejs';
const MAX_BYTES = 8_000_000;
const PER_DAY = 60;

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  const form = await req.formData().catch(() => null), file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a photo.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'The photo must be under 8 MB.' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer()), type = fileKind(bytes);
  if (!type || type === 'application/pdf') return NextResponse.json({ error: 'Use a JPG, PNG or WebP photo.' }, { status: 415 });
  const db = getSupabaseAdmin(), me = auth.user.id;
  const { data: listed } = await db.storage.from('catches').list(me, { limit: PER_DAY + 1, sortBy: { column: 'created_at', order: 'desc' } });
  const today = (listed ?? []).filter(o => o.created_at && Date.parse(o.created_at) > Date.now() - 86400000).length;
  if (today >= PER_DAY) return NextResponse.json({ error: 'That is the most photos for today. Try again tomorrow.' }, { status: 429 });
  let clean: Buffer;
  try { clean = await stripMetadata(bytes, type); } catch { return NextResponse.json({ error: 'That photo could not be read.' }, { status: 415 }); }
  const path = `${me}/${crypto.randomUUID()}.jpg`;
  const up = await db.storage.from('catches').upload(path, clean, { contentType: 'image/jpeg' });
  if (up.error) return NextResponse.json({ error: 'The upload failed. Please try again.' }, { status: 503 });
  return NextResponse.json({ url: db.storage.from('catches').getPublicUrl(path).data.publicUrl }, { status: 201 });
}
