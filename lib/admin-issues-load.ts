import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { DOCUMENTS, type DocKind } from '@/lib/charter-portal';
import { isHandled, type Issue, type IssueType, type LogEntry } from '@/lib/admin-issues';

type Row = Record<string, unknown>;
const s = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const LIMIT = 200;

/** Everything that needs a person, from every part of the site, with what has been done about it. */
export async function loadIssues(): Promise<{ issues: Issue[]; failed: IssueType[]; historyFailed: boolean }> {
  const db = getSupabaseAdmin(), now = Date.now(), iso = (t: number) => new Date(t).toISOString();
  const users = new Map<string, { email: string | null; confirmed: boolean; created: string }>();
  let usersFailed = false;
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) { usersFailed = true; break; }
    for (const u of data.users) users.set(u.id, { email: u.email ?? null, confirmed: Boolean(u.email_confirmed_at), created: u.created_at });
    if (data.users.length < 1000) break;
  }
  const failed: IssueType[] = [];
  const get = async (type: IssueType, q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Row[]> => {
    try { const r = await q; if (r.error) throw new Error(r.error.message); return (r.data ?? []) as Row[]; }
    catch (e) { console.error('[admin issues]', type, e instanceof Error ? e.message : 'failed'); failed.push(type); return []; }
  };
  const [charterMoney, reports, charterReports, refunds, overdue, suspended, operators, boats, dealers, documents, ending, dealerEnding, videos, bids, spots, spotPhotos, speciesReports, ideas, unsent, alerts, failures, deletions, contacts] = await Promise.all([
    get('charterMoney', db.from('charter_payments').select('booking_id,last_error,amount_fils,next_attempt_at,paid_at,charter_bookings(ref,boat_name,guest_id,updated_at)').not('last_error', 'is', null).or('refunded_at.is.null,paid_out_at.is.null').limit(LIMIT)),
    get('reports', db.from('moderation_reports').select('id,target_type,target_id,category,reason,reporter_id,created_at').eq('status', 'pending').limit(LIMIT)),
    get('charterReports', db.from('charter_reports').select('id,body,guest_id,created_at,charter_bookings(ref,boat_name)').is('outcome', null).limit(LIMIT)),
    get('refunds', db.from('commerce_orders').select('id,order_number,title,buyer_id,total_fils,updated_at').eq('status', 'refund_pending').limit(LIMIT)),
    get('overdue', db.from('commerce_orders').select('id,order_number,title,buyer_id,deliver_by,status').eq('kind', 'gear').in('status', ['paid', 'preparing', 'shipped']).lt('deliver_by', iso(now)).limit(LIMIT)),
    get('suspended', db.from('business_subscriptions').select('subscription_id,user_id,updated_at').eq('state', 'suspended').limit(LIMIT)),
    get('charters', db.from('charter_operators').select('user_id,business_name,submitted_at').eq('status', 'submitted').limit(LIMIT)),
    get('charters', db.from('charters').select('id,name,location,operator_id,created_at').eq('status', 'submitted').limit(LIMIT)),
    get('dealers', db.from('dealer_licences').select('id,user_id,business_name,licence_no,created_at').eq('status', 'pending').limit(LIMIT)),
    get('documents', db.from('charter_operator_documents').select('id,user_id,kind,expires_on,uploaded_at,charters(name)').eq('status', 'pending').limit(LIMIT)),
    get('expiring', db.from('charter_operator_documents').select('id,user_id,kind,expires_on,charters(name)').eq('status', 'approved').lte('expires_on', iso(now + 30 * 86400000).slice(0, 10)).limit(LIMIT)),
    get('expiring', db.from('dealer_licences').select('id,user_id,business_name,expires_on').eq('status', 'approved').lte('expires_on', iso(now + 30 * 86400000).slice(0, 10)).limit(LIMIT)),
    get('videos', db.from('featured_videos').select('id,title,source_url,user_id,created_at').eq('status', 'pending').limit(LIMIT)),
    get('bids', db.from('ad_banner_bids').select('id,business_name,business_email,total_amount_aed,user_id,created_at').eq('status', 'pending_approval').limit(LIMIT)),
    get('spots', db.from('spot_contributions').select('id,name,emirate,description,user_id,created_at').eq('status', 'pending').limit(LIMIT)),
    get('spotPhotos', db.from('spot_photos').select('id,user_id,spot_name,caption,photo_url,ai_check,created_at').eq('status', 'pending').limit(LIMIT)),
    get('species', db.from('species_reports').select('id,user_id,species,scientific_name,confidence_pct,kind,photo_url,latitude,longitude,ai_assessment,created_at').eq('status', 'pending').limit(LIMIT)),
    get('ideas', db.from('suggestions').select('id,title,body,category,status,user_id,created_at').in('status', ['pending', 'under_review']).limit(LIMIT)),
    get('unsent', db.from('suggestions').select('id,title,user_id,created_at,suggestion_deliveries(suggestion_id)').is('suggestion_deliveries', null).lt('created_at', iso(now - 3600000)).limit(LIMIT)),
    get('unalerted', db.rpc('pending_admin_alerts')),
    get('failures', db.from('signup_errors').select('id,error_message,email_domain,path,created_at').gte('created_at', iso(now - 30 * 86400000)).order('created_at', { ascending: false }).limit(LIMIT)),
    get('deletions', db.from('account_deletion_requests').select('user_id,email,requested_at,last_error').eq('status', 'pending').limit(LIMIT)),
    get('contact', db.from('contact_messages').select('id,name,email,subject,message,emailed_at,created_at').order('created_at', { ascending: false }).limit(LIMIT)),
  ]);
  const log: Row[] = []; let historyFailed = false;
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await db.from('admin_issue_log').select('issue_key,action,note,created_at').order('created_at', { ascending: false }).order('id').range(from, from + 999);
    if (error) { console.error('[admin issues] history', error.message); historyFailed = true; break; }
    log.push(...data); if (data.length < 1000) break;
  }
  const ids = [...new Set([...charterMoney.map(r => s(((r.charter_bookings ?? {}) as Row).guest_id)), ...reports.map(r => s(r.reporter_id)), ...charterReports.map(r => s(r.guest_id)), ...[...refunds, ...overdue].map(r => s(r.buyer_id)), ...[...suspended, ...videos, ...bids, ...spots, ...spotPhotos, ...speciesReports, ...ideas, ...unsent].map(r => s(r.user_id)), ...operators.map(r => s(r.user_id)), ...[...dealers, ...documents, ...ending, ...dealerEnding].map(r => s(r.user_id)), ...boats.map(r => s(r.operator_id)), ...[...users].filter(([, u]) => !u.confirmed).map(([id]) => id)])].filter(Boolean);
  // What a reported chat message said, so it can be judged without opening the conversation.
  const messageText = new Map<string, string>();
  const msgIds = reports.filter(r => r.target_type === 'message').map(r => s(r.target_id));
  if (msgIds.length) { const { data } = await db.from('messages').select('id,body').in('id', msgIds); for (const m of data ?? []) messageText.set(m.id, s(m.body)); }
  const names = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 100) { const { data } = await db.from('profiles').select('id,display_name,username').in('id', ids.slice(i, i + 100)); for (const p of data ?? []) names.set(p.id, p.display_name || p.username || ''); }
  const history = new Map<string, LogEntry[]>();
  for (const l of log) { const k = s(l.issue_key); history.set(k, [...(history.get(k) ?? []), { action: l.action as LogEntry['action'], note: s(l.note), at: s(l.created_at) }]); }
  const make = (type: IssueType, id: string, user: string, x: { title: string; detail?: string; at: unknown; href?: string | null; email?: string | null; who?: string }): Issue => {
    const key = `${type}:${id}`, entries = history.get(key) ?? [], u = users.get(user);
    return { key, type, id, title: x.title, detail: x.detail ?? '', who: x.who ?? names.get(user) ?? '', email: x.email ?? u?.email ?? null, at: s(x.at) || iso(now), href: x.href ?? null, handled: isHandled(entries), log: entries };
  };
  const booking = (r: Row) => (r.charter_bookings ?? {}) as Row;
  const docName = (r: Row) => DOCUMENTS[s(r.kind) as DocKind] ?? s(r.kind), boatName = (r: Row) => s(((r.charters ?? {}) as Row).name);
  const issues: Issue[] = [
    ...contacts.map(r => make('contact', s(r.id), '', { title: `${s(r.subject)}: ${s(r.name)}`, detail: `${r.emailed_at ? '' : 'Not emailed to info@; reply from here. '}${s(r.message)}`, at: r.created_at, email: s(r.email), who: s(r.name) })),
    ...charterMoney.map(r => make('charterMoney', s(r.booking_id), s(booking(r).guest_id), { title: `${s(booking(r).ref)}: ${s(booking(r).boat_name)}`, detail: `Tried again every 30 minutes. ${s(r.last_error)}`, at: booking(r).updated_at })),
    ...reports.map(r => make('reports', s(r.id), s(r.reporter_id), { title: `${({ thread: 'Forum post', reply: 'Forum reply', catch_comment: 'Catch comment', post: 'Feed post', post_comment: 'Feed comment', message: 'Chat message' } as Record<string, string>)[s(r.target_type)] ?? 'Post'} reported as ${s(r.category).replaceAll('_', ' ')}`, detail: r.target_type === 'message' ? [`“${messageText.get(s(r.target_id)) ?? '(message no longer there)'}”`, s(r.reason)].filter(Boolean).join(' — ') : s(r.reason), at: r.created_at, href: '/admin/moderation' })),
    ...charterReports.map(r => make('charterReports', s(r.id), s(r.guest_id), { title: `${s(booking(r).ref)}: ${s(booking(r).boat_name)}`, detail: s(r.body), at: r.created_at, href: '/admin/charters' })),
    ...refunds.map(r => make('refunds', s(r.id), s(r.buyer_id), { title: `${s(r.order_number)}: ${s(r.title)}`, detail: `AED ${(Number(r.total_fils) / 100).toLocaleString('en-AE')} being refunded`, at: r.updated_at })),
    ...overdue.map(r => make('overdue', s(r.id), s(r.buyer_id), { title: `${s(r.order_number)}: ${s(r.title)}`, detail: `Order is ${s(r.status)}; it should have arrived`, at: r.deliver_by })),
    ...suspended.map(r => make('suspended', s(r.subscription_id), s(r.user_id), { title: 'Business plan payment failed', at: r.updated_at })),
    ...operators.map(r => make('charters', s(r.user_id), s(r.user_id), { title: `Business: ${s(r.business_name)}`, at: r.submitted_at, href: '/admin/charters' })),
    ...boats.map(r => make('charters', s(r.id), s(r.operator_id), { title: `Boat: ${s(r.name)}`, detail: s(r.location), at: r.created_at, href: '/admin/charters' })),
    ...dealers.map(r => make('dealers', s(r.id), s(r.user_id), { title: s(r.business_name), detail: `Licence ${s(r.licence_no)}`, at: r.created_at, href: '/admin/dealers' })),
    ...documents.map(r => make('documents', s(r.id), s(r.user_id), { title: [docName(r), boatName(r)].filter(Boolean).join(', '), detail: `Expires ${s(r.expires_on)}`, at: r.uploaded_at, href: '/admin/charters' })),
    ...ending.map(r => make('expiring', s(r.id), s(r.user_id), { title: [docName(r), boatName(r)].filter(Boolean).join(', '), detail: `Expires ${s(r.expires_on)}`, at: r.expires_on, href: '/admin/charters' })),
    ...dealerEnding.map(r => make('expiring', s(r.id), s(r.user_id), { title: `Dealer licence, ${s(r.business_name)}`, detail: `Expires ${s(r.expires_on)}`, at: r.expires_on, href: '/admin/dealers' })),
    ...videos.map(r => make('videos', s(r.id), s(r.user_id), { title: s(r.title) || 'Channel', detail: s(r.source_url), at: r.created_at, href: '/admin/videos' })),
    ...bids.map(r => make('bids', s(r.id), s(r.user_id), { title: s(r.business_name), detail: `AED ${s(r.total_amount_aed)}`, email: s(r.business_email), at: r.created_at, href: '/admin/banner-bids' })),
    ...spots.map(r => make('spots', s(r.id), s(r.user_id), { title: [s(r.name), s(r.emirate)].filter(Boolean).join(', '), detail: s(r.description), at: r.created_at, href: '/admin/contributions' })),
    ...spotPhotos.map(r => { const ai = (r.ai_check ?? {}) as Row; return make('spotPhotos', s(r.id), s(r.user_id), { title: `Photo of ${s(r.spot_name)}`, detail: [s(r.caption), ai.verdict ? `AI check: ${s(ai.verdict)}${ai.people_identifiable ? ' A face or number plate may be readable.' : ''}` : ''].filter(Boolean).join('\n'), at: r.created_at, href: s(r.photo_url) || null }); }),
    ...speciesReports.map(r => { const a = (r.ai_assessment ?? {}) as Row; return make('species', s(r.id), s(r.user_id), { title: `${r.kind === 'possible_invasive' ? 'Possibly invasive' : 'Not in the guide'}: ${s(r.species)} (${s(r.scientific_name)})`, detail: [`${Math.round(Number(r.confidence_pct) * 100)}% sure. UAE status: ${s(a.uae_status) || 'unknown'}${a.reason ? ` — ${s(a.reason)}` : ''}`, s(a.reasoning), r.latitude != null ? `Caught near ${Number(r.latitude).toFixed(2)}, ${Number(r.longitude).toFixed(2)}${a.coast ? ` (${s(a.coast) === 'Persian Gulf' ? 'Arabian Gulf' : s(a.coast)})` : ''}` : ''].filter(Boolean).join('\n'), at: r.created_at, href: s(r.photo_url) || null }); }),
    ...ideas.map(r => make('ideas', s(r.id), s(r.user_id), { title: s(r.title), detail: `${s(r.status).replaceAll('_', ' ')}, ${s(r.category)}. ${s(r.body)}`, at: r.created_at, href: '/suggestions?sort=newest' })),
    ...unsent.map(r => make('unsent', s(r.id), s(r.user_id), { title: s(r.title), detail: 'support@ has not been emailed about this', at: r.created_at, href: '/suggestions?sort=newest' })),
    ...alerts.filter(r => Date.parse(s(r.created_at)) < now - 3600000).map(r => make('unalerted', `${s(r.kind)}-${s(r.ref_id)}`, '', { title: s(r.title), detail: `A ${s(r.kind)} support@ has not been emailed about`, at: r.created_at })),
    ...deletions.map(r => make('deletions', s(r.user_id), s(r.user_id), { title: `Delete the account of ${s(r.email) || 'a member'}`, detail: `Could not be removed automatically: ${s(r.last_error)}`, at: r.requested_at, email: s(r.email) || null, href: '/admin' })),
    ...failures.map(r => make('failures', s(r.id), '', { title: s(r.error_message), detail: [s(r.email_domain) && `Address at ${s(r.email_domain)}`, s(r.path)].filter(Boolean).join(', '), at: r.created_at })),
    ...[...users].filter(([, u]) => !u.confirmed).map(([id, u]) => make('unconfirmed', id, id, { title: u.email ?? 'No email', at: u.created })),
  ];
  if (usersFailed) failed.push('unconfirmed');
  return { issues, failed: [...new Set(failed)], historyFailed };
}
