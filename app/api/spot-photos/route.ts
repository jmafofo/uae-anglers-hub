/**
 * Anglers' photos of fishing spots, from Ocean Sentinel or the website.
 *
 * POST /api/spot-photos  (Bearer token or site sign-in)
 *   multipart/form-data: file (JPG, PNG or WebP, up to 8 MB), spot_key, spot_name,
 *   latitude?, longitude?, caption?, source? ('app' | 'web')
 *   → 201 { photo: { id, status: 'pending' } }
 *   The photo is re-encoded without location or camera details and waits for
 *   an admin before anyone else sees it.
 *
 * GET /api/spot-photos?spot_key=…  (public)
 *   → { photos: [{ id, url, caption, username, created_at }] }  approved only
 */
import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { MODEL_FAST, replyText } from '@/lib/ai-models';
import { z } from 'zod';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { fileKind } from '@/lib/charter-portal';
import { approvedSpotPhotos, resolveSpotKey, stripMetadata } from '@/lib/field-data-db';

export const runtime = 'nodejs';
const MAX_BYTES = 8_000_000;
const PER_DAY = 20;

const fields = z.object({
  spot_key: z.string().trim().regex(/^[a-z0-9-]{2,80}$/),
  spot_name: z.string().trim().min(2).max(80),
  latitude: z.coerce.number().min(22).max(26.6).optional(),
  longitude: z.coerce.number().min(51).max(56.9).optional(),
  caption: z.string().trim().max(200).optional(),
  source: z.enum(['app', 'web']).default('app'),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  const get = (k: string) => { const v = form?.get(k); return typeof v === 'string' && v.trim() ? v : undefined; };
  const parsed = fields.safeParse({ spot_key: get('spot_key'), spot_name: get('spot_name'), latitude: get('latitude'), longitude: get('longitude'), caption: get('caption'), source: get('source') });
  if (!(file instanceof File) || !parsed.success) return NextResponse.json({ error: 'Choose a photo and a spot.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'The photo must be under 8 MB.' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer()), type = fileKind(bytes);
  if (!type || type === 'application/pdf') return NextResponse.json({ error: 'Use a JPG, PNG or WebP photo.' }, { status: 415 });

  const db = getSupabaseAdmin(), me = auth.user.id, f = parsed.data;
  const { count } = await db.from('spot_photos').select('id', { count: 'exact', head: true }).eq('user_id', me).gte('created_at', new Date(Date.now() - 86400000).toISOString());
  if ((count ?? 0) >= PER_DAY) return NextResponse.json({ error: 'That is the most photos for today. Try again tomorrow.' }, { status: 429 });

  // The app's own spot list uses its own keys; file the photo under the guide's spot when we can.
  const spot = await resolveSpotKey(f.spot_key, { latitude: f.latitude, longitude: f.longitude }).catch(() => null);
  let clean: Buffer;
  try { clean = await stripMetadata(bytes, type); } catch { return NextResponse.json({ error: 'That photo could not be read.' }, { status: 415 }); }
  const path = `${spot?.slug ?? f.spot_key}/${crypto.randomUUID()}.jpg`;
  const up = await db.storage.from('spot-photos').upload(path, clean, { contentType: 'image/jpeg' });
  if (up.error) return NextResponse.json({ error: 'The upload failed. Please try again.' }, { status: 503 });
  const url = db.storage.from('spot-photos').getPublicUrl(path).data.publicUrl;

  const { data: row, error } = await db.from('spot_photos').insert({
    user_id: me, spot_key: spot?.slug ?? f.spot_key, spot_name: spot?.name ?? f.spot_name,
    latitude: f.latitude ?? null, longitude: f.longitude ?? null, photo_url: url, storage_path: path,
    caption: f.caption ?? null, source: f.source,
  }).select('id,status').single();
  if (error) { await db.storage.from('spot-photos').remove([path]); return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 503 }); }

  // A quick look by the AI helps the reviewer; it never blocks the upload.
  const check = await aiCheck(clean).catch(() => null);
  if (check) await db.from('spot_photos').update({ ai_check: check }).eq('id', row.id);

  return NextResponse.json({ photo: { id: row.id, status: row.status } }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('spot_key') ?? '';
  if (!/^[a-z0-9-]{2,80}$/.test(key)) return NextResponse.json({ error: 'spot_key is required' }, { status: 400 });
  const photos = await approvedSpotPhotos(key);
  return NextResponse.json({ photos }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
}

async function aiCheck(jpeg: Buffer): Promise<{ is_fishing_place: boolean; people_identifiable: boolean; verdict: string } | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const small = await (await import('sharp')).default(jpeg).resize({ width: 800, height: 800, fit: 'inside' }).jpeg({ quality: 70 }).toBuffer();
  const res = await client.messages.create({
    model: MODEL_FAST, max_tokens: 2000, output_config: { effort: 'low' },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: small.toString('base64') } },
      { type: 'text', text: 'This photo was sent as a picture of a fishing spot in the UAE. Reply with JSON only: {"is_fishing_place": true|false (shows water, shore, pier, marina, rocks or similar), "people_identifiable": true|false (a face or car number plate is clearly readable), "verdict": "<one short sentence for the reviewer>"}' },
    ] }],
  });
  const text = replyText(res);
  const j = JSON.parse(text.replace(/```(?:json)?/g, '').trim());
  return { is_fishing_place: Boolean(j.is_fishing_place), people_identifiable: Boolean(j.people_identifiable), verdict: String(j.verdict ?? '').slice(0, 300) };
}
