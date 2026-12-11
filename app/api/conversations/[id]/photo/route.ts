/**
 * POST /api/conversations/:id/photo  (multipart: file)
 * Stores a chat photo privately (location data removed, max 2000 px) and
 * returns { path } to send as a photo message. Members only.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { stripMetadata } from '@/lib/field-data-db';
import { membership } from '@/lib/chat-load';

const MAX_BYTES = 12 * 1024 * 1024;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const db = getSupabaseAdmin();
  if (!(await membership(db, id, auth.user.id))) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof Blob) || !/^image\//.test(file.type)) return NextResponse.json({ error: 'Choose a photo' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Photo is too large (max 12 MB)' }, { status: 413 });
  let jpeg: Buffer;
  try { jpeg = await stripMetadata(new Uint8Array(await file.arrayBuffer()), file.type); }
  catch { return NextResponse.json({ error: 'That file could not be read as a photo' }, { status: 400 }); }
  const path = `${id}/${crypto.randomUUID()}.jpg`;
  const { error } = await db.storage.from('chat-media').upload(path, jpeg, { contentType: 'image/jpeg', upsert: false });
  if (error) {
    console.error('[chat photo]', error.message);
    return NextResponse.json({ error: 'Could not upload the photo' }, { status: 500 });
  }
  return NextResponse.json({ path });
}
