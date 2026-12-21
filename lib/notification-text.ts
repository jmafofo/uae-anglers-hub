import { toLocale, translate, type Locale } from './i18n/config';
import { loadMessages, english } from './i18n/messages';

/**
 * Notifications are stored with English text written by database triggers
 * (supabase/migrations: notify_on_new_reply, notify_on_new_message, ...) and a
 * few routes. This turns the known wordings into the reader's language for the
 * website bell, the app's notification list and phone alerts. The people's,
 * clubs' and threads' own names, and what members wrote, stay as they are.
 * A wording not listed here is shown in English, as stored.
 */
type Rule = { type: string; re: RegExp; key: string; vars?: string[] };

const TITLES: Rule[] = [
  { type: 'new_reply', re: /^New reply on "([\s\S]*)"$/, key: 'notif.reply_own', vars: ['thread'] },
  { type: 'new_reply', re: /^New reply in "([\s\S]*)"$/, key: 'notif.reply_joined', vars: ['thread'] },
  { type: 'mention', re: /^You were mentioned in a reply$/, key: 'notif.mention_reply' },
  { type: 'mention', re: /^You were mentioned in a thread$/, key: 'notif.mention_thread' },
  { type: 'mention', re: /^You were mentioned in a catch comment$/, key: 'notif.mention_catch' },
  { type: 'new_thread', re: /^New thread in ([\s\S]*)$/, key: 'notif.new_thread', vars: ['category'] },
  { type: 'catch_comment', re: /^New comment on your catch$/, key: 'notif.catch_comment' },
  { type: 'connection_request', re: /^([\s\S]*) wants to connect$/, key: 'notif.connect_request', vars: ['name'] },
  { type: 'connection_accepted', re: /^([\s\S]*) accepted your request$/, key: 'notif.connect_accepted', vars: ['name'] },
  { type: 'club_invite', re: /^You've been invited to ([\s\S]*)$/, key: 'notif.club_invite', vars: ['club'] },
  { type: 'new_message', re: /^([\s\S]*) sent you a message$/, key: 'notif.message', vars: ['name'] },
  { type: 'new_message', re: /^([\s\S]+?) in ([\s\S]+)$/, key: 'notif.message_group', vars: ['name', 'group'] },
  { type: 'suggestion_status', re: /^Your suggestion is back in the queue$/, key: 'notif.sugg_pending' },
  { type: 'suggestion_status', re: /^Your suggestion is being reviewed$/, key: 'notif.sugg_under_review' },
  { type: 'suggestion_status', re: /^Your suggestion is planned$/, key: 'notif.sugg_planned' },
  { type: 'suggestion_status', re: /^Your suggestion has been added to UAEAngler$/, key: 'notif.sugg_implemented' },
  { type: 'suggestion_status', re: /^We won’t be going ahead with your suggestion$/, key: 'notif.sugg_declined' },
];

const BODIES: Rule[] = [
  { type: 'connection_request', re: /^Accept to chat with each other\.$/, key: 'notif.connect_request_body' },
  { type: 'connection_accepted', re: /^You can now chat with each other\.$/, key: 'notif.connect_accepted_body' },
  { type: 'club_invite', re: /^([\s\S]*) invited you to join ([\s\S]*)$/, key: 'notif.club_invite_body', vars: ['name', 'club'] },
];

// Placeholder names the triggers use when a name is missing.
const STAND_INS: Record<string, string> = { Someone: 'notif.someone', 'a club': 'notif.a_club', 'a group': 'notif.a_group' };

function apply(rules: Rule[], type: string, text: string, tr: (k: string, v?: Record<string, string>) => string): string {
  for (const r of rules) {
    if (r.type !== type) continue;
    const m = r.re.exec(text);
    if (!m) continue;
    const vars: Record<string, string> = {};
    (r.vars ?? []).forEach((v, i) => { const raw = m[i + 1]; vars[v] = STAND_INS[raw] ? tr(STAND_INS[raw]) : raw; });
    return tr(r.key, vars);
  }
  return text;
}

export type NotificationText = { type: string; title: string; body?: string | null };

/** The title and body in `lang` (any of the 11 site languages; anything else means English). */
export async function localizeNotification<T extends NotificationText>(n: T, lang: string | null | undefined): Promise<T> {
  const locale: Locale = toLocale(lang);
  if (locale === 'en') return n;
  const messages = await loadMessages(locale);
  const tr = (k: string, v?: Record<string, string>) => translate(messages, english, k, v);
  return { ...n, title: apply(TITLES, n.type, n.title, tr), body: n.body ? apply(BODIES, n.type, n.body, tr) : n.body };
}

/** For tests: every phrase key the rules use. */
export const NOTIFICATION_KEYS = [...new Set([...TITLES, ...BODIES].map(r => r.key).concat(Object.values(STAND_INS)))];
