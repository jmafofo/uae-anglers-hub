export const ISSUE_TYPES = {
  contact: 'Contact form message', charterMoney: 'Charter payment stuck', charterReports: 'Charter problem', reports: 'Reported post', refunds: 'Refund in progress', overdue: 'Late shop order', suspended: 'Failed plan payment',
  charters: 'Charter to approve', documents: 'Charter document to check', expiring: 'Licence expiring', dealers: 'Dealer licence to check', videos: 'Video to approve', bids: 'Advert to approve', spots: 'Suggested spot', spotPhotos: 'Spot photo to check', species: 'New or non-native fish', ideas: 'Member suggestion',
  unsent: 'Suggestion not delivered', unalerted: 'Review alert not delivered', failures: 'Failed sign-up', unconfirmed: 'Email not confirmed', deletions: 'Account deletion to finish',
} as const;
export type IssueType = keyof typeof ISSUE_TYPES;
export const ATTENTION: Record<IssueType, string> = { contact: 'Messages sent with the contact form; reply by email', charterMoney: 'Charter refunds or payouts that are stuck', charterReports: 'Charter problems to decide', reports: 'Reported posts to review', refunds: 'Refunds in progress', overdue: 'Shop orders past their delivery date', suspended: 'Business plans with failed payments', charters: 'Charter businesses and boats to approve', documents: 'Charter documents to check', expiring: 'Licences and certificates ending within 30 days, or ended', dealers: 'Dealer licences to check', videos: 'Videos waiting for approval', bids: 'Adverts waiting for approval', spots: 'Suggested fishing spots, including places found from clusters of catches', spotPhotos: 'Anglers\' photos of fishing spots waiting for approval', species: 'Fish identified that are not in the species guide, or that are not native to the UAE', ideas: 'Member suggestions still open', unsent: 'Suggestions that have not reached support@', unalerted: 'Review alerts that have not reached support@', failures: 'Failed sign-ups in the last 30 days', unconfirmed: 'Members who have not confirmed their email', deletions: 'Accounts members asked to delete that need finishing by hand' };
export type Urgency = 'high' | 'normal' | 'low';
/** Money, safety and broken promises first; then people waiting; then tidying up. */
export const URGENCY: Record<IssueType, Urgency> = { contact: 'high', charterMoney: 'high', charterReports: 'high', reports: 'high', refunds: 'high', overdue: 'high', suspended: 'high', unsent: 'high', unalerted: 'high', charters: 'normal', documents: 'normal', expiring: 'normal', dealers: 'normal', videos: 'normal', bids: 'normal', spots: 'normal', spotPhotos: 'normal', species: 'normal', ideas: 'normal', failures: 'low', unconfirmed: 'low', deletions: 'high' };
export type LogEntry = { action: 'handled' | 'reopened' | 'note' | 'acted'; note: string; at: string };
export type Issue = { key: string; type: IssueType; id: string; title: string; detail: string; who: string; email: string | null; at: string; href: string | null; handled: boolean; log: LogEntry[] };
export type Filters = { q: string; type: IssueType | 'all'; state: 'open' | 'handled' | 'all'; urgency: Urgency | 'all'; age: 'all' | 'day' | 'week' | 'older'; sort: 'urgent' | 'newest' | 'oldest' | 'type' };
export const DEFAULTS: Filters = { q: '', type: 'all', state: 'open', urgency: 'all', age: 'all', sort: 'urgent' };
export const SORTS: Record<Filters['sort'], string> = { urgent: 'Most urgent first', newest: 'Newest first', oldest: 'Oldest first', type: 'By type' };

const DAY = 86400000, rank = { high: 0, normal: 1, low: 2 };
export function isHandled(log: LogEntry[]) {
  const last = [...log].filter(l => l.action === 'handled' || l.action === 'reopened').sort((a, b) => b.at.localeCompare(a.at))[0];
  return last?.action === 'handled';
}
export function applyFilters(issues: Issue[], f: Filters, now: number) {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return issues.filter(i => {
    const age = now - Date.parse(i.at), text = `${i.title} ${i.detail} ${i.who} ${i.email ?? ''} ${ISSUE_TYPES[i.type]}`.toLowerCase();
    return (f.type === 'all' || i.type === f.type) && (f.state === 'all' || (f.state === 'handled') === i.handled) && (f.urgency === 'all' || URGENCY[i.type] === f.urgency)
      && (f.age === 'all' || (f.age === 'day' ? age <= DAY : f.age === 'week' ? age <= 7 * DAY : age > 7 * DAY)) && words.every(w => text.includes(w));
  }).sort((a, b) => f.sort === 'newest' ? b.at.localeCompare(a.at) : f.sort === 'oldest' ? a.at.localeCompare(b.at)
    : f.sort === 'type' ? ISSUE_TYPES[a.type].localeCompare(ISSUE_TYPES[b.type]) || a.at.localeCompare(b.at)
    : rank[URGENCY[a.type]] - rank[URGENCY[b.type]] || a.at.localeCompare(b.at));
}
/** Reads filters from the address, ignoring anything unknown. */
export function readFilters(p: { get(k: string): string | null }): Filters {
  const pick = <T extends string>(k: string, ok: readonly string[], d: T) => { const v = p.get(k); return (v && ok.includes(v) ? v : d) as T; };
  return { q: (p.get('q') ?? '').slice(0, 100), type: pick('type', Object.keys(ISSUE_TYPES), DEFAULTS.type), state: pick('state', ['open', 'handled', 'all'], DEFAULTS.state), urgency: pick('urgency', ['high', 'normal', 'low'], DEFAULTS.urgency), age: pick('age', ['day', 'week', 'older'], DEFAULTS.age), sort: pick('sort', Object.keys(SORTS), DEFAULTS.sort) };
}
export function writeFilters(f: Filters) {
  const q = new URLSearchParams();
  for (const k of Object.keys(DEFAULTS) as (keyof Filters)[]) if (f[k] !== DEFAULTS[k]) q.set(k, f[k]);
  return q.toString();
}
/** What can be done from the list itself. `go` opens the page where the decision needs more than a click. */
export type Action = { label: string; method: 'POST' | 'PATCH'; url: string; body: Record<string, unknown>; note?: 'reason' | 'admin_notes' | 'note'; needsNote?: boolean; confirm?: string };
export function actionsFor(i: Pick<Issue, 'type' | 'id' | 'key'>): Action[] {
  const own = (label: string, action: string): Action => ({ label, method: 'POST', url: '/api/admin/issues', body: { action, key: i.key } });
  switch (i.type) {
    case 'reports': return [{ label: 'Keep the post', method: 'POST', url: `/api/admin/moderation/reports/${i.id}`, body: { action: 'dismiss' }, note: 'reason' }, { label: 'Remove the post', method: 'POST', url: `/api/admin/moderation/reports/${i.id}`, body: { action: 'uphold' }, note: 'reason', confirm: 'Remove this post for everyone?' }];
    case 'charterReports': return (['full', 'half', 'none'] as const).map(o => ({ label: { full: 'Full refund', half: 'Half refund', none: 'No refund' }[o], method: 'POST', url: '/api/admin/charters', body: { kind: 'report', id: i.id, status: o }, note: 'note', confirm: 'This decision is final and both sides are told. Continue?' }));
    case 'spots': return [{ label: 'Reject', method: 'POST', url: `/api/admin/contributions/${i.id}`, body: { action: 'reject' }, note: 'admin_notes', needsNote: true }];
    case 'spotPhotos': return [{ label: 'Approve', method: 'POST', url: '/api/admin/field-data', body: { kind: 'photo', id: i.id, decision: 'approve' } }, { label: 'Reject', method: 'POST', url: '/api/admin/field-data', body: { kind: 'photo', id: i.id, decision: 'reject' }, note: 'note' }];
    case 'species': return [
      { label: 'Confirm: native, new to the guide', method: 'POST', url: '/api/admin/field-data', body: { kind: 'species', id: i.id, decision: 'confirm', status: 'native' }, note: 'note', confirm: 'Add this fish to the species guide as native?' },
      { label: 'Confirm: introduced', method: 'POST', url: '/api/admin/field-data', body: { kind: 'species', id: i.id, decision: 'confirm', status: 'introduced' }, note: 'note', confirm: 'Record this fish as introduced to the UAE?' },
      { label: 'Confirm: invasive', method: 'POST', url: '/api/admin/field-data', body: { kind: 'species', id: i.id, decision: 'confirm', status: 'invasive' }, note: 'note', confirm: 'Record this fish as invasive in the UAE?' },
      { label: 'Reject (wrong ID)', method: 'POST', url: '/api/admin/field-data', body: { kind: 'species', id: i.id, decision: 'reject' }, note: 'note' },
    ];
    case 'videos': return [{ label: 'Reject', method: 'POST', url: '/api/admin/videos', body: { id: i.id, status: 'rejected' }, note: 'note', needsNote: true }];
    case 'ideas': return ([['under_review', 'Reviewing'], ['planned', 'Planned'], ['implemented', 'Added'], ['declined', 'Decline']] as const).map(([status, label]) => ({ label, method: 'PATCH', url: `/api/suggestions/${i.id}`, body: { status } }));
    case 'unsent': return [own('Send again', 'sendSuggestions')];
    case 'unalerted': return [own('Send now', 'sendAlerts')];
    case 'unconfirmed': return [own('Resend confirmation email', 'resendConfirmation')];
    default: return [];
  }
}
