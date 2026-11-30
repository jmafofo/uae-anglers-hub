import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { sendReviewAlert, type ReviewItem } from '@/lib/email';

/** Emails support once about each report, spot or video waiting for review. */
export async function sendAdminAlerts() {
  const db = getSupabaseAdmin();
  const { data, error } = await db.rpc('pending_admin_alerts');
  if (error) throw new Error(error.message);
  const items = (data ?? []) as Array<ReviewItem & { ref_id: string }>;
  if (!items.length) return 0;
  // The same set of items gives the same key, so a repeat after a failed save is dropped by the mail service.
  const key = createHash('sha256').update(items.map(i => `${i.kind}:${i.ref_id}`).sort().join()).digest('hex').slice(0, 40);
  await sendReviewAlert(items, `review-${key}`);
  const { error: saveError } = await db.from('admin_alerts').upsert(items.map(i => ({ kind: i.kind, ref_id: i.ref_id })), { onConflict: 'kind,ref_id', ignoreDuplicates: true });
  if (saveError) throw new Error(saveError.message);
  return items.length;
}
