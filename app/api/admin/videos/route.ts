import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { lookupVideo, parseYouTube } from '@/lib/youtube';
import { channelUploads, resolveChannelId } from '@/lib/channel-uploads';

async function requireAdmin(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth;
  const { data } = await getSupabaseAdmin().from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  return data?.is_admin ? auth : { ok: false as const, response: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
}
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const { data, error } = await getSupabaseAdmin().from('featured_videos').select('id,kind,source_url,video_id,title,creator,status,created_at,profiles!featured_videos_user_id_fkey(username,display_name)').in('status', ['pending', 'approved']).order('status', { ascending: false }).order('created_at').limit(200);
  if (error) return NextResponse.json({ error: 'Videos are unavailable' }, { status: 503 });
  return NextResponse.json({ videos: data });
}
const input = z.object({ id: z.uuid(), status: z.enum(['approved', 'rejected']), note: z.string().trim().max(500).default(''), videoUrl: z.string().trim().max(300).default('') });
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
  const b = body.data, db = getSupabaseAdmin();
  const { data: current } = await db.from('featured_videos').select('kind,source_url,video_id').eq('id', b.id).maybeSingle();
  if (!current) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const change: Record<string, unknown> = { status: b.status, review_note: b.note || null, reviewed_by: auth.user.id, reviewed_at: new Date().toISOString() };
  if (b.status === 'approved') {
    const link = b.videoUrl ? parseYouTube(b.videoUrl) : null;
    if (b.videoUrl && link?.kind !== 'video') return NextResponse.json({ error: 'That isn’t a YouTube video link.' }, { status: 400 });
    let videoId = link?.kind === 'video' ? link.id : current.video_id;
    if (current.kind === 'channel') {
      // A featured channel is followed: its newest uploads lead the home page.
      const channelId = await resolveChannelId(current.source_url);
      if (!channelId) return NextResponse.json({ error: 'YouTube didn’t find this channel. Try again, or decline it.' }, { status: 409 });
      change.channel_id = channelId;
      if (!videoId) videoId = (await channelUploads(channelId, true))[0]?.videoId ?? null;
    }
    if (!videoId) return NextResponse.json({ error: 'This channel has no public uploads yet. Paste a video from it.' }, { status: 400 });
    const found = await lookupVideo(videoId);
    if (typeof found === 'string') return NextResponse.json({ error: found === 'error' ? 'YouTube didn’t respond. Try again.' : 'That video is no longer available to show.' }, { status: 409 });
    Object.assign(change, { video_id: videoId, title: found.title, creator: found.creator });
  }
  const { error } = await db.from('featured_videos').update(change).eq('id', b.id);
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'That video is already listed.' : 'Could not save' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
