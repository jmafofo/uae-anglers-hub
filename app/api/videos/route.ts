import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getVideoRanking } from '@/lib/videos';
import { monthKey } from '@/lib/video-month';
import { lookupVideo, parseYouTube } from '@/lib/youtube';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const videos = await getVideoRanking();
    let liked: string[] = [], mine: unknown[] = [];
    if (req.headers.get('authorization')) {
      const auth = await requireAuthUniversal(req);
      if (auth.ok) {
        const db = getSupabaseAdmin();
        const [likes, own] = await Promise.all([
          db.from('video_likes').select('video').eq('user_id', auth.user.id).eq('month', monthKey()),
          db.from('featured_videos').select('id,kind,source_url,title,status,review_note').eq('user_id', auth.user.id).order('created_at', { ascending: false }).limit(20),
        ]);
        liked = (likes.data ?? []).map(l => l.video); mine = own.data ?? [];
      }
    }
    return NextResponse.json({ videos, liked, mine }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return NextResponse.json({ error: 'Videos are unavailable' }, { status: 503 }); }
}

const input = z.object({ url: z.string().trim().min(5).max(300), permission: z.literal(true) });
export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req); if (!auth.ok) return auth.response;
  if (!auth.user.email_confirmed_at) return NextResponse.json({ error: 'Confirm your email address first.' }, { status: 403 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'Add a link and confirm you have permission to share it.' }, { status: 400 });
  const link = parseYouTube(body.data.url);
  if (!link) return NextResponse.json({ error: 'That isn’t a YouTube video or channel link.' }, { status: 400 });
  const db = getSupabaseAdmin();
  const { count, error: countError } = await db.from('featured_videos').select('id', { count: 'exact', head: true }).eq('user_id', auth.user.id).eq('status', 'pending');
  if (countError) return NextResponse.json({ error: 'Please try again later.' }, { status: 503 });
  if ((count ?? 0) >= 5) return NextResponse.json({ error: 'You already have 5 submissions waiting for review.' }, { status: 429 });
  const row: Record<string, unknown> = { user_id: auth.user.id, kind: link.kind, source_url: link.url };
  if (link.kind === 'video') {
    const found = await lookupVideo(link.id);
    if (found === 'error') return NextResponse.json({ error: 'YouTube didn’t respond. Please try again.' }, { status: 502 });
    if (found === 'unavailable') return NextResponse.json({ error: 'That video is private, removed, or can’t be shown on other sites.' }, { status: 400 });
    Object.assign(row, { video_id: link.id, title: found.title, creator: found.creator });
  }
  const { error } = await db.from('featured_videos').insert(row);
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'That has already been submitted.' : 'It could not be saved. Please try again.' }, { status: error.code === '23505' ? 409 : 503 });
  return NextResponse.json({ ok: true });
}
