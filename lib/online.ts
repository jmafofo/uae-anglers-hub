/** Seen within this long counts as online. Browsers report once a minute, so one missed report is allowed. */
export const ONLINE_MS = 150_000;
export type OnlineMember = { id: string; username: string; name: string; avatar: string | null; emirate: string | null; canMessage: boolean };
export type OnlineData = { online: OnlineMember[]; recent: Array<OnlineMember & { when: 'today' | 'week' }> };
export type ActivityRow = { id: string; username: string; display_name: string | null; avatar_url: string | null; emirate: string | null; last_seen_at: string; can_message: boolean };

/** Splits members into online now and recently active. Exact times never leave the server. */
export function groupMembers(rows: ActivityRow[], now = Date.now()): OnlineData {
  const out: OnlineData = { online: [], recent: [] };
  for (const r of rows) {
    const member = { id: r.id, username: r.username, name: r.display_name || r.username, avatar: r.avatar_url, emirate: r.emirate, canMessage: r.can_message };
    const ago = now - Date.parse(r.last_seen_at);
    if (ago < ONLINE_MS) out.online.push(member);
    else out.recent.push({ ...member, when: ago < 86_400_000 ? 'today' : 'week' });
  }
  return out;
}
