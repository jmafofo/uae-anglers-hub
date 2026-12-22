import { getSupabaseAdmin } from '@/lib/supabase-admin';

/** entryId: the channel's featured entry, which members like when one of its uploads plays. */
export type Upload = { videoId: string; title: string; creator: string; published: string; entryId?: string };

const CHANNEL = /^UC[\w-]{22}$/;
const HOUR = 3600;

const decode = (s: string) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .trim();
const tag = (xml: string, name: string) => { const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]) : ''; };

/** Reads a channel's public upload feed, newest first. */
export function parseFeed(xml: string): Upload[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const author = e.match(/<author>([\s\S]*?)<\/author>/)?.[1] ?? '';
    return { videoId: tag(e, 'yt:videoId'), title: tag(e, 'title').slice(0, 200), creator: tag(author, 'name').slice(0, 120), published: tag(e, 'published') };
  }).filter(u => /^[\w-]{11}$/.test(u.videoId) && u.title && u.creator && !Number.isNaN(Date.parse(u.published)))
    .sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
}

/** The channel ID behind a channel address (handles and custom names are looked up on YouTube). */
export async function resolveChannelId(channelUrl: string): Promise<string | null> {
  const direct = channelUrl.match(/^https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})$/)?.[1];
  if (direct) return direct;
  if (!/^https:\/\/www\.youtube\.com\/(@[\w.-]{3,30}|c\/[\w.-]{1,60}|user\/[\w.-]{1,60})$/.test(channelUrl)) return null;
  try {
    const r = await fetch(channelUrl, { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!r.ok) return null;
    const html = await r.text();
    const id = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/)?.[1]
      ?? html.match(/"externalId":"(UC[\w-]{22})"/)?.[1];
    return id ?? null;
  } catch { return null; }
}

/** A channel's uploads, newest first; empty when YouTube doesn't answer. */
export async function channelUploads(channelId: string, fresh = false): Promise<Upload[]> {
  if (!CHANNEL.test(channelId)) return [];
  try {
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { signal: AbortSignal.timeout(8000), ...(fresh ? { cache: 'no-store' as const } : { next: { revalidate: HOUR } }) });
    return r.ok ? parseFeed(await r.text()) : [];
  } catch { return []; }
}

/** Only uploads that are public and may be played on other sites. */
async function embeddable(videoId: string): Promise<boolean> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`, { signal: AbortSignal.timeout(8000), next: { revalidate: HOUR } });
    return r.ok;
  } catch { return false; }
}

/** The newest uploads of every featured channel, `perChannel` each, newest first. */
export async function latestChannelUploads(perChannel = 2): Promise<Upload[]> {
  const { data, error } = await getSupabaseAdmin().from('featured_videos').select('id,channel_id').eq('status', 'approved').not('channel_id', 'is', null);
  if (error) throw error;
  const entries = new Map<string, string>();
  for (const r of data ?? []) if (!entries.has(r.channel_id as string)) entries.set(r.channel_id as string, r.id as string);
  const channels = [...entries.keys()].slice(0, 30);
  const lists = await Promise.all(channels.map(async id => {
    const picked: Upload[] = [];
    for (const u of (await channelUploads(id)).slice(0, perChannel + 3)) {
      if (picked.length === perChannel) break;
      if (await embeddable(u.videoId)) picked.push({ ...u, entryId: entries.get(id) });
    }
    return picked;
  }));
  return lists.flat().sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
}
