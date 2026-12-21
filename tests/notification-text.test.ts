import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { localizeNotification, NOTIFICATION_KEYS } from '../lib/notification-text';

const root = path.resolve(__dirname, '..');
const en = JSON.parse(fs.readFileSync(path.join(root, 'locales/en.json'), 'utf8')) as Record<string, string>;

test('every notification phrase exists in English', () => {
  assert.deepEqual(NOTIFICATION_KEYS.filter(k => !(k in en)), []);
});

test('English notifications are left exactly as stored', async () => {
  const n = { type: 'new_message', title: 'Sam sent you a message', body: 'hi' };
  assert.deepEqual(await localizeNotification(n, 'en'), n);
  assert.deepEqual(await localizeNotification(n, null), n);
});

test('stored English wordings are translated, names and member text kept', async () => {
  const ar = JSON.parse(fs.readFileSync(path.join(root, 'locales/ar.json'), 'utf8')) as Record<string, string>;
  const fill = (k: string, v: Record<string, string>) => ar[k].replace(/\{(\w+)\}/g, (_, x) => v[x]);
  const cases: [string, string, string | null, string, string | null][] = [
    ['new_message', 'Sam Lee sent you a message', 'tight lines!', fill('notif.message', { name: 'Sam Lee' }), 'tight lines!'],
    ['new_message', 'Sam in Dubai Kayakers', 'x', fill('notif.message_group', { name: 'Sam', group: 'Dubai Kayakers' }), 'x'],
    ['new_message', 'Someone sent you a message', 'x', fill('notif.message', { name: ar['notif.someone'] }), 'x'],
    ['new_reply', 'New reply on "Best bait at Mina"', 'try squid', fill('notif.reply_own', { thread: 'Best bait at Mina' }), 'try squid'],
    ['new_reply', 'New reply in "Best bait at Mina"', 'try squid', fill('notif.reply_joined', { thread: 'Best bait at Mina' }), 'try squid'],
    ['connection_request', 'Sam wants to connect', 'Accept to chat with each other.', fill('notif.connect_request', { name: 'Sam' }), ar['notif.connect_request_body']],
    ['club_invite', "You've been invited to a club", 'Someone invited you to join a club', fill('notif.club_invite', { club: ar['notif.a_club'] }), fill('notif.club_invite_body', { name: ar['notif.someone'], club: ar['notif.a_club'] })],
    ['suggestion_status', 'Your suggestion is planned', 'Night fishing map', ar['notif.sugg_planned'], 'Night fishing map'],
    ['charter_booking', 'Booking confirmed', 'x', 'Booking confirmed', 'x'],
  ];
  for (const [type, title, body, wantTitle, wantBody] of cases) {
    const out = await localizeNotification({ type, title, body }, 'ar');
    assert.equal(out.title, wantTitle, title);
    assert.equal(out.body, wantBody, title);
  }
});

test('the reply trigger and the translator agree on wording', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/20261221120000_reply_participants_push_language.sql'), 'utf8');
  assert.match(sql, /'New reply in "' \|\| left\(thread_record\.title, 60\) \|\| '"'/);
  assert.match(sql, /'New reply on "' \|\| left\(thread_record\.title, 60\) \|\| '"'/);
});
