import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { memberStats, needsAttention, setupChecks, uaeDayStart, type Member } from '@/lib/admin-overview';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const db = getSupabaseAdmin();
  const { data: me } = await db.from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  if (!me?.is_admin) return NextResponse.json({ error: 'Admins only' }, { status: 403 });

  try {
    const users = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
    const profiles = new Map<string, { display_name: string | null; username: string | null; subscription_tier: string | null; subscription_status: string | null; ocean_sentinel_premium: boolean | null; verified_retailer: boolean | null; created_at: string }>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from('profiles').select('id,display_name,username,subscription_tier,subscription_status,ocean_sentinel_premium,verified_retailer,created_at').order('id').range(from, from + 999);
      if (error) throw error;
      for (const p of data) profiles.set(p.id, p);
      if (data.length < 1000) break;
    }
    const members: Member[] = users.map(u => {
      const p = profiles.get(u.id);
      return { id: u.id, email: u.email ?? '', name: p?.display_name ?? null, username: p?.username ?? null, joined: u.created_at, confirmed: Boolean(u.email_confirmed_at), lastSignIn: u.last_sign_in_at ?? null,
        method: (u.app_metadata?.providers as string[] | undefined)?.join(', ') || u.app_metadata?.provider || 'email', plan: p?.subscription_tier === 'business' ? 'business' as const : p?.ocean_sentinel_premium ? 'ocean_sentinel' as const : 'free' as const };
    }).sort((a, b) => b.joined.localeCompare(a.joined));
    const byId = new Map(members.map(m => [m.id, m]));

    const now = Date.now(), iso = (t: number) => new Date(t).toISOString();
    // A failed count is null, never zero.
    const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => { const r = await q; if (r.error) console.error('[admin overview]', r.error); return r.error ? null : r.count; };
    const c = (table: string) => db.from(table).select('*', { count: 'exact', head: true });
    const [videos, reports, spots, bids, suspended, overdue, refunds, ideas, unsent, unalerted, failures, visitsToday, visitsWeek, subs, slots, boosts, paidAds, orders] = await Promise.all([
      count(c('featured_videos').eq('status', 'pending')),
      count(c('moderation_reports').eq('status', 'pending')),
      count(c('spot_contributions').eq('status', 'pending')),
      count(c('ad_banner_bids').eq('status', 'pending_approval')),
      count(c('business_subscriptions').eq('state', 'suspended')),
      count(c('commerce_orders').eq('kind', 'gear').in('status', ['paid', 'preparing', 'shipped']).lt('deliver_by', iso(now))),
      count(c('commerce_orders').eq('status', 'refund_pending')),
      count(c('suggestions').in('status', ['pending', 'under_review'])),
      count(db.from('suggestions').select('id,suggestion_deliveries(suggestion_id)', { count: 'exact', head: true }).is('suggestion_deliveries', null).lt('created_at', iso(now - 3600000))),
      Promise.resolve(db.rpc('pending_admin_alerts')).then(r => r.error ? null : (r.data as Array<{ created_at: string }>).filter(a => Date.parse(a.created_at) < now - 3600000).length),
      count(c('signup_errors').gte('created_at', iso(now - 7 * 86400000))),
      count(c('site_visits').gte('visited_at', iso(uaeDayStart(now)))),
      count(c('site_visits').gte('visited_at', iso(now - 7 * 86400000))),
      db.from('business_subscriptions').select('user_id,state,created_at').order('created_at', { ascending: false }).limit(500),
      db.from('slot_purchases').select('user_id,amount_aed,created_at').order('created_at', { ascending: false }).limit(200),
      db.from('boost_purchases').select('user_id,amount_aed,created_at').order('created_at', { ascending: false }).limit(200),
      db.from('ad_banner_bids').select('user_id,business_name,total_amount_aed,status,created_at').eq('stripe_capture_status', 'captured').not('stripe_payment_intent_id', 'is', null).order('created_at', { ascending: false }).limit(200),
      db.from('commerce_orders').select('buyer_id,order_number,title,total_fils,commission_fils,status,created_at').not('status', 'in', '(awaiting_payment,cancelled)').order('created_at', { ascending: false }).limit(200),
    ]);
    const failed = [subs, slots, boosts, paidAds, orders].some(r => r.error);
    const who = (id: string) => { const m = byId.get(id); return m?.name || m?.username || m?.email || 'Deleted member'; };
    const paid = [
      ...(subs.data ?? []).map(s => ({ kind: 'Business subscription', who: who(s.user_id), detail: s.state as string, amount: null as number | null, at: s.created_at as string })),
      ...(slots.data ?? []).map(s => ({ kind: 'Listing slots', who: who(s.user_id), detail: '', amount: Number(s.amount_aed), at: s.created_at as string })),
      ...(boosts.data ?? []).map(s => ({ kind: 'Boosted listing', who: who(s.user_id), detail: '', amount: Number(s.amount_aed), at: s.created_at as string })),
      ...(paidAds.data ?? []).map(s => ({ kind: 'Advertising', who: s.business_name as string, detail: s.status as string, amount: Number(s.total_amount_aed), at: s.created_at as string })),
      ...(orders.data ?? []).map(s => ({ kind: 'Shop order', who: who(s.buyer_id), detail: `${s.title} · ${String(s.status).replaceAll('_', ' ')}`, amount: s.total_fils / 100, at: s.created_at as string })),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100);
    const unverified = [...profiles.values()].filter(p => p.subscription_tier === 'business' && !p.verified_retailer).length;
    const stats = memberStats(members, now);

    return NextResponse.json({
      stats, visits: { today: visitsToday, week: visitsWeek }, members: members.slice(0, 500),
      plans: { business: members.filter(m => m.plan === 'business').length, ocean: members.filter(m => m.plan === 'ocean_sentinel').length },
      paid, paidComplete: !failed, setup: setupChecks(process.env),
      attention: needsAttention([
        { key: 'reports', label: 'Reported posts to review', count: reports, href: '/admin/moderation' },
        { key: 'videos', label: 'Videos waiting for approval', count: videos, href: '/admin/videos' },
        { key: 'dealers', label: 'Business dealers to verify', count: unverified, href: '/admin/dealers' },
        { key: 'bids', label: 'Adverts waiting for approval', count: bids, href: '/admin/banner-bids' },
        { key: 'spots', label: 'Suggested fishing spots', count: spots, href: '/admin/contributions' },
        { key: 'ideas', label: 'Member suggestions still open', count: ideas, href: '/suggestions' },
        { key: 'unsent', label: 'Suggestions that have not reached support@', count: unsent, href: '/suggestions?sort=newest' },
        { key: 'unalerted', label: 'Review alerts that have not reached support@', count: unalerted },
        { key: 'refunds', label: 'Refunds in progress', count: refunds },
        { key: 'overdue', label: 'Shop orders past their delivery date', count: overdue },
        { key: 'suspended', label: 'Business plans with failed payments', count: suspended },
        { key: 'failures', label: 'Failed sign-ups in the last 7 days', count: failures },
        { key: 'unconfirmed', label: 'Members who have not confirmed their email', count: stats.unconfirmed, href: '#members' },
      ]),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('[admin overview]', e instanceof Error ? e.message : 'failed');
    return NextResponse.json({ error: 'The overview could not be loaded. Please try again.' }, { status: 503 });
  }
}
