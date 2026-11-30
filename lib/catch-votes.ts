import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { monthKey } from '@/lib/video-month';

export type RankedCatch = { id: string; species: string; weightKg: number | null; photo: string; angler: string; username: string | null; likes: number };
export async function getCatchRanking(offset = 0): Promise<RankedCatch[]> {
  const { data, error } = await getSupabaseAdmin().rpc('catch_ranking', { p_month: monthKey(new Date(), offset) });
  if (error) throw error;
  return ((data ?? []) as Array<{ id: string; species: string; weight_kg: number | null; photo: string; angler: string | null; username: string | null; likes: number }>)
    .map(c => ({ id: c.id, species: c.species, weightKg: c.weight_kg === null ? null : Number(c.weight_kg), photo: c.photo, angler: c.angler ?? 'A community angler', username: c.username, likes: Number(c.likes) }));
}
