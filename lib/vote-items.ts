import { cache } from 'react';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { monthKey, type RankedVideo } from '@/lib/video-month';
import type { RankedCatch } from '@/lib/catch-votes';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One approved video, with this month's likes. */
export const getVideo = cache(async (id: string): Promise<RankedVideo | null> => {
  if (!UUID.test(id)) return null;
  const db = getSupabaseAdmin();
  const { data, error } = await db.from('featured_videos').select('id,video_id,title,creator').eq('id', id).eq('status', 'approved').maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { count, error: countError } = await db.from('video_likes').select('video', { count: 'exact', head: true }).eq('video', id).eq('month', monthKey());
  if (countError) throw countError;
  return { id: data.id, videoId: data.video_id, title: data.title, creator: data.creator, likes: count ?? 0 };
});

export type VoteCatch = RankedCatch & { open: boolean };
type CatchRow = { id: string; species: string; weight_kg: number | null; photo_url: string | null; photo_urls: string[] | null; created_at: string; identification_status: string | null; profiles: { display_name: string | null; username: string | null } | null };
/** One public catch with a photo. Never selects a location. `open` follows the database's contest rule. */
export const getCatch = cache(async (id: string): Promise<VoteCatch | null> => {
  if (!UUID.test(id)) return null;
  const db = getSupabaseAdmin();
  const { data, error } = await db.from('catches').select('id,species,weight_kg,photo_url,photo_urls,created_at,identification_status,profiles!catches_user_id_fkey(display_name,username)').eq('id', id).eq('is_public', true).maybeSingle();
  if (error) throw error;
  const c = data as unknown as CatchRow | null;
  const photo = c?.photo_urls?.[0] || c?.photo_url;
  if (!c || !photo) return null;
  const { count, error: countError } = await db.from('catch_likes').select('catch_id', { count: 'exact', head: true }).eq('catch_id', id);
  if (countError) throw countError;
  return {
    id: c.id, species: c.species, weightKg: c.weight_kg === null ? null : Number(c.weight_kg), photo,
    angler: c.profiles?.display_name ?? c.profiles?.username ?? 'A community angler', username: c.profiles?.username ?? null, likes: count ?? 0,
    open: monthKey(new Date(c.created_at)) === monthKey() && (c.identification_status ?? 'identified') === 'identified',
  };
});
export const catchName = (c: { species: string; weightKg: number | null }) => `${c.species}${c.weightKg ? `, ${c.weightKg} kg` : ''}`;
