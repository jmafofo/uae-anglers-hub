import { Resend } from 'resend';
import { getSupabaseAdmin } from './supabase-admin';
import { addDays, buildIssue, isOfficial, renderIssue, type Coast, type Issue, type Rule } from './weekly-update';
import { fetchPlaces, fetchReleases } from './weekly-sources';

const SITE = 'https://uaeangler.com';
const FROM = 'UAEAngler <notifications@uaeangler.com>';
export type Issues = Record<Coast, Issue>;

/** Rule changes added to Admin > News since the previous update, with an official link. */
export async function newRules(weekStart: string): Promise<Rule[]> {
  const db = getSupabaseAdmin();
  const { data: last, error: lastError } = await db.from('weekly_update_issues').select('built_at').lt('week_start', weekStart).order('week_start', { ascending: false }).limit(1).maybeSingle();
  if (lastError) throw new Error(lastError.message);
  const since = last?.built_at ?? new Date(Date.parse(addDays(weekStart, -30))).toISOString();
  const now = new Date().toISOString();
  const { data, error } = await db.from('news_items').select('headline,excerpt,source_url,source_name')
    .eq('category', 'regulation').or(`created_at.gt.${since},published_at.gt.${since}`).lte('published_at', now).order('published_at', { ascending: false }).limit(5);
  if (error) throw new Error(error.message);
  return (data ?? []).filter(n => isOfficial(n.source_url)).map(n => ({ headline: n.headline, summary: n.excerpt, url: n.source_url!, source: n.source_name || new URL(n.source_url!).hostname }));
}

export async function composeIssues(weekStart: string, allowNoWeather: boolean): Promise<Issues> {
  const rules = await newRules(weekStart);
  const places = await fetchPlaces().catch(e => { if (!allowNoWeather) throw e; console.error('[weekly]', e.message); return []; });
  const make = (c: Coast) => buildIssue(weekStart, c, places, rules);
  return { gulf: make('gulf'), oman: make('oman'), both: make('both') };
}

/** Everyone gets the same stored issue, however many runs it takes. */
export async function getOrCreateIssues(weekStart: string, allowNoWeather: boolean): Promise<Issues> {
  const db = getSupabaseAdmin();
  const read = async () => { const { data, error } = await db.from('weekly_update_issues').select('content').eq('week_start', weekStart).maybeSingle(); if (error) throw new Error(error.message); return data?.content as Issues | undefined; };
  const stored = await read(); if (stored) return stored;
  const content = await composeIssues(weekStart, allowNoWeather);
  const { error } = await db.from('weekly_update_issues').upsert({ week_start: weekStart, content }, { onConflict: 'week_start', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  return (await read())!;
}

export async function sendWeekly(weekStart: string, allowNoWeather: boolean, limit = 50) {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not configured');
  const db = getSupabaseAdmin(), resend = new Resend(process.env.RESEND_API_KEY);
  const issues = await getOrCreateIssues(weekStart, allowNoWeather);
  const { data, error } = await db.rpc('claim_weekly_updates', { p_week: weekStart, p_limit: limit });
  if (error) throw new Error(error.message);
  const out = { sent: 0, skipped: 0, failed: 0 };
  for (const m of (data ?? []) as { user_id: string; email: string; coast: Coast; token: string }[]) {
    const issue = issues[m.coast]; let status: 'sent' | 'skipped' | 'failed' = 'skipped';
    if (issue.notable) {
      const { html, text } = renderIssue(issue, `${SITE}/weekly-updates/unsubscribe?u=${m.token}`);
      try {
        const r = await resend.emails.send({
          from: FROM, to: m.email, replyTo: 'info@uaeangler.com', subject: issue.subject, html, text,
          headers: { 'List-Unsubscribe': `<${SITE}/api/weekly-updates/unsubscribe?u=${m.token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        }, { idempotencyKey: `weekly-${weekStart}-${m.user_id}` });
        status = r.error ? 'failed' : 'sent';
        if (r.error) console.error('[weekly]', r.error.name);
      } catch (e) { status = 'failed'; console.error('[weekly]', e instanceof Error ? e.name : 'failed'); }
      await new Promise(r => setTimeout(r, 550)); // mail service allows two a second
    }
    const { error: saveError } = await db.from('weekly_update_deliveries').update({ status, updated_at: new Date().toISOString() }).eq('week_start', weekStart).eq('user_id', m.user_id);
    if (saveError) console.error('[weekly] save', saveError.message);
    out[status]++;
  }
  return out;
}

/** Tells support once about each new fishing release, to read and add in Admin > News. */
export async function alertReleases() {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not configured');
  const db = getSupabaseAdmin(), urls = await fetchReleases();
  if (!urls.length) return 0;
  const { data, error } = await db.from('official_release_alerts').select('url').in('url', urls);
  if (error) throw new Error(error.message);
  const fresh = urls.filter(u => !data.some(d => d.url === u));
  if (!fresh.length) return 0;
  const { error: mailError } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM, to: 'support@uaeangler.com', subject: 'Official fishing announcement to check',
    text: `These official announcements may change a fishing rule. Read them. If one does, add it in https://uaeangler.com/admin/news under Regulation with the official link, and it will be in the next weekly update.\n\n${fresh.join('\n')}`,
  });
  if (mailError) throw new Error(mailError.message);
  const { error: saveError } = await db.from('official_release_alerts').upsert(fresh.map(url => ({ url })), { onConflict: 'url', ignoreDuplicates: true });
  if (saveError) throw new Error(saveError.message);
  return fresh.length;
}
