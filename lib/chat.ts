/**
 * Chat message kinds and the rules for them. Pure functions, shared by the
 * API and tests. Every card message also carries a readable line in `body`,
 * so the website and older app versions show something sensible.
 */

export const MESSAGE_KINDS = ['text', 'photo', 'spot', 'location', 'plan', 'poll'] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const REACTIONS = ['👍', '❤️', '😂', '🎣', '🐟', '🔥', '😮', '🙏'] as const;
export const PLAN_CHOICES = ['going', 'maybe', 'no'] as const;

export type Point = { lat: number; lon: number };
export type SpotRef = Point & { slug?: string; name: string };
export type Attachment =
  | { path: string }
  | SpotRef
  | (Point & { label?: string })
  | { title: string; starts_at: string; spot?: SpotRef | null; notes?: string }
  | { question: string; options: string[] };

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const inUae = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= 21 && lat <= 27.5 && lon >= 50.5 && lon <= 57.5;

function point(raw: Record<string, unknown>): Point | null {
  const lat = Number(raw.lat), lon = Number(raw.lon);
  return inUae(lat, lon) ? { lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6 } : null;
}

function spotRef(raw: unknown): SpotRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>, p = point(r), name = str(r.name, 80);
  if (!p || !name) return null;
  const slug = str(r.slug, 80);
  return { ...p, name, ...(slug && /^[a-z0-9-]+$/.test(slug) ? { slug } : {}) };
}

/** Day and time in UAE time for the readable line, e.g. "Fri 12 Dec, 05:30". */
export function uaeTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/**
 * Checks a message before it is saved. Returns the cleaned attachment and
 * body, or an error to show. `conversationId` is used to check photo paths.
 */
export function prepareMessage(input: { kind?: unknown; body?: unknown; attachment?: unknown }, conversationId: string, now = Date.now()):
  { ok: true; kind: MessageKind; body: string; attachment: Attachment | null } | { ok: false; error: string } {
  const kind = (MESSAGE_KINDS as readonly string[]).includes(String(input.kind ?? 'text')) ? (String(input.kind ?? 'text') as MessageKind) : null;
  if (!kind) return { ok: false, error: 'Unknown message type' };
  const text = str(input.body, 4000);
  const a = (input.attachment && typeof input.attachment === 'object' ? input.attachment : {}) as Record<string, unknown>;

  switch (kind) {
    case 'text':
      return text ? { ok: true, kind, body: text, attachment: null } : { ok: false, error: 'Message must be 1–4000 characters' };
    case 'photo': {
      const path = str(a.path, 200);
      if (!new RegExp(`^${conversationId}/[0-9a-f-]{36}\\.jpg$`).test(path)) return { ok: false, error: 'Upload the photo first' };
      return { ok: true, kind, body: text || '📷 Photo', attachment: { path } };
    }
    case 'spot': {
      const s = spotRef(a);
      if (!s) return { ok: false, error: 'Choose a spot in the UAE' };
      return { ok: true, kind, body: text || `📍 Spot: ${s.name}`, attachment: s };
    }
    case 'location': {
      const p = point(a);
      if (!p) return { ok: false, error: 'Location must be in the UAE' };
      const label = str(a.label, 80);
      return { ok: true, kind, body: text || `📍 Location${label ? `: ${label}` : ''}`, attachment: { ...p, ...(label ? { label } : {}) } };
    }
    case 'plan': {
      const title = str(a.title, 80);
      const t = Date.parse(String(a.starts_at ?? ''));
      if (!title) return { ok: false, error: 'Give the plan a title' };
      if (!Number.isFinite(t) || t < now - 86400000 || t > now + 366 * 86400000) return { ok: false, error: 'Choose a date within the next year' };
      const starts_at = new Date(t).toISOString();
      const spot = a.spot ? spotRef(a.spot) : null;
      const notes = str(a.notes, 500);
      return { ok: true, kind, body: `🎣 Plan: ${title} — ${uaeTime(starts_at)}${spot ? ` at ${spot.name}` : ''}`, attachment: { title, starts_at, spot, ...(notes ? { notes } : {}) } };
    }
    case 'poll': {
      const question = str(a.question, 200);
      const options = Array.isArray(a.options) ? a.options.map(o => str(o, 80)).filter(Boolean) : [];
      if (!question) return { ok: false, error: 'Write the question' };
      if (options.length < 2 || options.length > 6 || new Set(options.map(o => o.toLowerCase())).size !== options.length) return { ok: false, error: 'Give 2 to 6 different answers' };
      return { ok: true, kind, body: `📊 Poll: ${question}`, attachment: { question, options } };
    }
  }
}

/** Whether a choice is a valid answer to this plan or poll message. */
export function validChoice(kind: string, attachment: unknown, choice: unknown): boolean {
  if (kind === 'plan') return (PLAN_CHOICES as readonly string[]).includes(String(choice));
  if (kind === 'poll') {
    const n = Number(choice), opts = (attachment as { options?: unknown[] } | null)?.options ?? [];
    return Number.isInteger(n) && n >= 0 && n < opts.length && String(choice) === String(n);
  }
  return false;
}

/** Counts of each answer, plus who chose what (first names only for plans), and the asker's own answer. */
export function tallyResponses(rows: { user_id: string; choice: string }[], me: string, names: Map<string, string>) {
  const counts: Record<string, number> = {}, who: Record<string, string[]> = {};
  let mine: string | null = null;
  for (const r of rows) {
    counts[r.choice] = (counts[r.choice] ?? 0) + 1;
    (who[r.choice] ??= []).push(names.get(r.user_id) ?? 'Angler');
    if (r.user_id === me) mine = r.choice;
  }
  return { counts, who, mine };
}

/** Reactions grouped by emoji, with whether the asker reacted. */
export function tallyReactions(rows: { user_id: string; emoji: string }[], me: string) {
  const by = new Map<string, { emoji: string; count: number; mine: boolean }>();
  for (const r of rows) {
    const e = by.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    e.count++; if (r.user_id === me) e.mine = true;
    by.set(r.emoji, e);
  }
  return [...by.values()].sort((a, b) => b.count - a.count);
}

/** A short, unguessable invite code for a group link. */
export function newInviteCode(): string {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, b => abc[b % abc.length]).join('');
}
