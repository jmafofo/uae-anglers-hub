export type YouTubeLink = { kind: 'video'; id: string; url: string } | { kind: 'channel'; url: string };

/** Recognises YouTube video and channel addresses and rebuilds them, so nothing a member typed is ever fetched or linked as is. */
export function parseYouTube(raw: string): YouTubeLink | null {
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  let id: string | null | undefined;
  if (host === 'youtu.be') id = parts[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') id = url.searchParams.get('v');
    else if (['shorts', 'live', 'embed'].includes(parts[0])) id = parts[1];
    else if (/^@[\w.-]{3,30}$/.test(parts[0] ?? '')) return { kind: 'channel', url: `https://www.youtube.com/${parts[0].toLowerCase()}` };
    else if (parts[0] === 'channel' && /^UC[\w-]{22}$/.test(parts[1] ?? '')) return { kind: 'channel', url: `https://www.youtube.com/channel/${parts[1]}` };
    else if (['c', 'user'].includes(parts[0]) && /^[\w.-]{1,60}$/.test(parts[1] ?? '')) return { kind: 'channel', url: `https://www.youtube.com/${parts[0]}/${parts[1]}` };
  }
  return id && /^[\w-]{11}$/.test(id) ? { kind: 'video', id, url: `https://www.youtube.com/watch?v=${id}` } : null;
}

/** Confirms the video is public and may be embedded, and gets its real title and channel name. */
export async function lookupVideo(id: string): Promise<{ title: string; creator: string } | 'unavailable' | 'error'> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if ([400, 401, 403, 404].includes(r.status)) return 'unavailable';
    if (!r.ok) return 'error';
    const d = await r.json();
    const title = String(d.title ?? '').trim().slice(0, 200), creator = String(d.author_name ?? '').trim().slice(0, 120);
    return title && creator ? { title, creator } : 'unavailable';
  } catch { return 'error'; }
}
