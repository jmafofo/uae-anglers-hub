import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { monthKey, type RankedVideo } from '@/lib/video-month';

export async function getVideoRanking(offset = 0): Promise<RankedVideo[]> {
  const { data, error } = await getSupabaseAdmin().rpc('video_ranking', { p_month: monthKey(new Date(), offset) });
  if (error) throw error;
  return ((data ?? []) as Array<{ id: string; video_id: string; title: string; creator: string; likes: number }>)
    .map(v => ({ id: v.id, videoId: v.video_id, title: v.title, creator: v.creator, likes: Number(v.likes) }));
}
