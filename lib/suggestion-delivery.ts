import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { sendSuggestionToSupport } from '@/lib/email';

/** Embeds the delivery so undelivered suggestions can be found with `.is('suggestion_deliveries', null)`. */
export const UNDELIVERED = 'id,user_id,title,body,category,created_at,suggestion_deliveries(suggestion_id)';

/**
 * Emails suggestions that have not reached support yet, oldest first. Safe to run twice: each email
 * carries its suggestion's id, so the mail service drops a repeat within 24 hours.
 */
export async function deliverSuggestions(limit = 10) {
  const db = getSupabaseAdmin();
  const result = { sent: 0, errors: [] as string[] };
  const { data, error } = await db.from('suggestions').select(UNDELIVERED).is('suggestion_deliveries', null).order('created_at').limit(limit);
  if (error) return { ...result, errors: [error.message] };
  for (const s of data ?? []) {
    try {
      const [{ data: profile }, { data: account }] = await Promise.all([
        db.from('profiles').select('username,display_name').eq('id', s.user_id).maybeSingle(),
        db.auth.admin.getUserById(s.user_id),
      ]);
      const user = account?.user;
      await sendSuggestionToSupport({
        id: s.id, title: s.title, body: s.body, category: s.category, createdAt: s.created_at,
        author: profile?.display_name || profile?.username || 'A member',
        // Only a confirmed address is known to belong to the member.
        replyTo: user?.email_confirmed_at ? user.email : undefined,
      });
      const { error: saveError } = await db.from('suggestion_deliveries').upsert({ suggestion_id: s.id });
      if (saveError) throw new Error(saveError.message);
      result.sent++;
    } catch (e) {
      result.errors.push(`${s.id}: ${e instanceof Error ? e.message : 'failed'}`);
    }
  }
  if (result.errors.length) console.error('[suggestions] delivery', result.errors);
  return result;
}
