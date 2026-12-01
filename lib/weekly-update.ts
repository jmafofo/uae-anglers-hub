import { moonPhases, type MoonName } from './moon';

export type Coast = 'gulf' | 'oman' | 'both';
export type DayForecast = { date: string; wind: number; gust: number; wave: number; pressure: number };
export type Place = { name: string; coast: 'gulf' | 'oman'; days: DayForecast[] };
export type Rule = { headline: string; summary: string | null; url: string; source: string };
export type Item = { title: string; text: string };
export type Issue = { weekStart: string; subject: string; notable: boolean; moon: Item[]; weather: Item[]; rules: Rule[] };

const DAY = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(Date.parse(d) + n * DAY);
export const uaeDate = (d: Date) => iso(d.getTime() + 4 * 3600e3);
/** The Friday that this week's update covers: the next one, or today's. */
export const weekStartFor = (now: Date) => { const d = uaeDate(now); return addDays(d, (5 - new Date(d).getUTCDay() + 7) % 7); };
export const label = (d: string) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const range = (a: string, b: string) => a === b ? label(a) : `${label(a)} to ${label(b)}`;

// Only announcements on a regulator's or the official news service's own site count as a rule change.
const OFFICIAL = ['ead.gov.ae', 'moccae.gov.ae', 'u.ae', 'uaelegislation.gov.ae', 'wam.ae', 'mediaoffice.abudhabi', 'mediaoffice.ae', 'dm.gov.ae', 'dubai.ae', 'epaa.shj.ae', 'epda.rak.ae'];
export function isOfficial(url: string | null | undefined): boolean {
  try {
    const u = new URL(url ?? ''); const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && OFFICIAL.some(o => host === o || host.endsWith(`.${o}`));
  } catch { return false; }
}

const MOON_TEXT: Record<MoonName, string> = {
  'New moon': 'Dark nights and spring tides: the biggest rise and fall and the strongest current. Many anglers plan around the turn of the tide.',
  'Full moon': 'Bright nights and spring tides: the biggest rise and fall and the strongest current. Many anglers fish dusk to dawn.',
  'First quarter': 'Neap tides: a smaller rise and fall and gentler current, which makes it easier to hold bottom.',
  'Last quarter': 'Neap tides: a smaller rise and fall and gentler current, which makes it easier to hold bottom.',
};
const strong = (n: MoonName) => n === 'New moon' || n === 'Full moon';

export type SeaState = 'calm' | 'moderate' | 'rough';
export const seaState = (d: DayForecast): SeaState =>
  d.wave >= 1 || d.wind >= 30 || d.gust >= 45 ? 'rough' : d.wave <= 0.5 && d.wind <= 20 ? 'calm' : 'moderate';

function runs(days: DayForecast[]) {
  const out: { state: SeaState; days: DayForecast[] }[] = [];
  for (const d of days) { const s = seaState(d), last = out.at(-1); if (last?.state === s) last.days.push(d); else out.push({ state: s, days: [d] }); }
  return out;
}

export function buildIssue(weekStart: string, coast: Coast, places: Place[], rules: Rule[]): Issue {
  const end = addDays(weekStart, 7);
  // UAE midnight to UAE midnight.
  const from = new Date(Date.parse(weekStart) - 4 * 3600e3), to = new Date(Date.parse(end) - 4 * 3600e3);
  const ahead = moonPhases(from, new Date(to.getTime() + 35 * DAY));
  const inWeek = ahead.filter(p => p.at < to);
  const window = (p: { at: Date }) => range(addDays(uaeDate(p.at), -2), addDays(uaeDate(p.at), 2));
  const moon: Item[] = inWeek.map(p => ({ title: `${p.name}, ${label(uaeDate(p.at))}`, text: `${MOON_TEXT[p.name]}${strong(p.name) ? ` Strongest around ${window(p)}.` : ''}` }));
  const later = ahead.filter(p => p.at >= to && strong(p.name)).slice(0, 2);
  if (later.length) moon.push({ title: 'Dates to plan for', text: later.map(p => `${p.name} ${label(uaeDate(p.at))} (spring tides about ${window(p)})`).join('. ') + '.' });

  const weather: Item[] = []; let changing = false; const rough = new Set<string>();
  for (const p of places.filter(p => coast === 'both' || p.coast === coast)) {
    const days = p.days.filter(d => d.date >= weekStart && d.date < end);
    if (!days.length) continue;
    const r = runs(days), text: string[] = [];
    if (r.length > 1) changing = true;
    for (const x of r) {
      if (x.state === 'rough') x.days.forEach(d => rough.add(d.date));
      const waves = Math.max(...x.days.map(d => d.wave)), wind = Math.max(...x.days.map(d => d.wind)), gust = Math.max(...x.days.map(d => d.gust));
      text.push(`${range(x.days[0].date, x.days.at(-1)!.date)}: ${x.state === 'rough' && waves < 1 ? 'windy' : x.state}, waves to ${waves.toFixed(1)} m, wind to ${Math.round(wind)} km/h${x.state === 'rough' ? `, gusts to ${Math.round(gust)}` : ''}.`);
    }
    const first = r.findIndex(x => x.state === 'rough');
    if (first === 0) changing = true;
    if (first > 0) text.push(`Plan for before ${label(r[first].days[0].date)}, while the sea is easier.`);
    else if (first === 0 && r[1]) text.push(`Conditions ease from ${label(r[1].days[0].date)}.${r[0].days.some(d => d.wave >= 1) ? ' Shallow water may stay coloured for a day or so.' : ''}`);
    let drop = { d: '', by: 0 };
    days.forEach((d, i) => { const by = i ? days[i - 1].pressure - d.pressure : 0; if (by > drop.by) drop = { d: d.date, by }; });
    if (drop.by >= 4) { changing = true; text.push(`Air pressure falls into ${label(drop.d)}. Many anglers expect fish to feed ahead of a fall and slow down afterwards.`); }
    weather.push({ title: p.name, text: text.join(' ') });
  }
  const main = inWeek.find(p => strong(p.name));
  const r = [...rough].sort();
  const bits = [rules.length ? (rules.length === 1 ? 'Rule update' : `${rules.length} rule updates`) : '', main ? `${main.name} ${label(uaeDate(main.at))}` : '', r.length ? `Windy or rough from ${label(r[0])}` : ''].filter(Boolean);
  return { weekStart, subject: bits.length ? `${bits.join(' · ')}` : 'Your fishing week', notable: !!(rules.length || main || changing), moon, weather, rules };
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
export const FOOTNOTE = 'Forecasts change. Check the National Center of Meteorology before going out. Bite notes are angler experience, not a promise.';

export type Invite = { yes: string; no: string };
export function renderIssue(issue: Issue, unsubscribeUrl: string, invite?: Invite) {
  const site = 'https://uaeangler.com';
  const items = (x: Item[]) => x.map(i => `<p style="margin:0 0 14px;line-height:1.55"><strong>${esc(i.title)}</strong><br>${esc(i.text)}</p>`).join('');
  const h = (t: string) => `<h2 style="font-family:Georgia,serif;font-weight:normal;color:#15313f;font-size:22px;margin:30px 0 12px">${t}</h2>`;
  const rules = issue.rules.map(r => `<p style="margin:0 0 14px;line-height:1.55"><strong>${esc(r.headline)}</strong>${r.summary ? `<br>${esc(r.summary)}` : ''}<br><a href="${esc(r.url)}" style="color:#23675e">Read the official notice (${esc(r.source)})</a></p>`).join('');
  const html = `<div style="background:#f1f6f5;padding:24px 12px"><div style="font-family:Inter,system-ui,Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;padding:28px;color:#26424d">
<p style="margin:0;color:#23675e;font-weight:600">UAEAngler</p><h1 style="font-family:Georgia,serif;font-weight:normal;color:#15313f;font-size:30px;margin:8px 0 0">Your fishing week</h1><p style="margin:6px 0 0">${esc(range(issue.weekStart, addDays(issue.weekStart, 6)))}</p>
${invite ? `<p style="margin:20px 0 14px;line-height:1.55">You are a UAEAngler member, so here is our new weekly fishing update. We will send more only if you ask for it.</p><p style="margin:0 0 10px"><a href="${esc(invite.yes)}" style="display:inline-block;background:#23675e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;margin:0 8px 8px 0">Yes, send it weekly</a><a href="${esc(invite.no)}" style="display:inline-block;border:1px solid #23675e;color:#23675e;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:600">No, stop these emails</a></p>` : ''}${rules ? h('Rules and laws') + rules : ''}${issue.moon.length ? h('Moon and tides') + items(issue.moon) : ''}${h('Sea and weather')}${issue.weather.length ? items(issue.weather) + '<p style="font-size:13px;color:#4b626b">Forecast data: <a href="https://open-meteo.com/" style="color:#23675e">Open-Meteo</a>, CC BY 4.0</p>' : '<p>The forecast was unavailable when this was written. <a href="https://uaeangler.com/weather" style="color:#23675e">See current conditions</a>.</p>'}
<p style="margin:26px 0"><a href="${site}/weather" style="background:#23675e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Check today's conditions</a></p>
<p style="font-size:13px;color:#4b626b;line-height:1.5">${esc(FOOTNOTE)}</p>
<p style="font-size:13px;color:#4b626b;line-height:1.5;border-top:1px solid #dce5e4;padding-top:14px">${invite ? 'This is the only one we send unless you say yes.' : 'You asked for this on UAEAngler. At most one email a week, and none in a quiet week.'} <a href="${esc(unsubscribeUrl)}" style="color:#23675e">Unsubscribe</a> or <a href="${site}/settings?tab=notifications" style="color:#23675e">change your coast</a>.</p></div></div>`;
  const text = [`Your fishing week: ${range(issue.weekStart, addDays(issue.weekStart, 6))}`,
    ...(invite ? [`Our new weekly fishing update. We will send more only if you ask for it.\nYes, send it weekly: ${invite.yes}\nNo, stop these emails: ${invite.no}`] : []),
    ...issue.rules.map(r => `${r.headline}\n${r.summary ?? ''}\n${r.url}`), ...[...issue.moon, ...issue.weather].map(i => `${i.title}\n${i.text}`),
    ...(issue.weather.length ? [] : ['The forecast was unavailable when this was written.']),
    'Forecast data: Open-Meteo, CC BY 4.0', FOOTNOTE, `Unsubscribe: ${unsubscribeUrl}`].join('\n\n');
  return { html, text };
}
