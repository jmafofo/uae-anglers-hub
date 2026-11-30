import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { catchName, getCatch, getVideo } from '@/lib/vote-items';

export const runtime = 'nodejs';

/** Only our own storage and YouTube thumbnails, small, and in a format the renderer accepts. */
async function loadPhoto(src: string): Promise<string | null> {
  try {
    const url = new URL(src), own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname;
    if (url.protocol !== 'https:' || (url.hostname !== own && url.hostname !== 'i.ytimg.com')) return null;
    const r = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    const type = r.headers.get('content-type')?.split(';')[0] ?? '';
    if (!r.ok || !['image/jpeg', 'image/png'].includes(type) || Number(r.headers.get('content-length') ?? 0) > 6e6) return null;
    const bytes = Buffer.from(await r.arrayBuffer());
    return bytes.length > 6e6 ? null : `data:${type};base64,${bytes.toString('base64')}`;
  } catch { return null; }
}
/** The renderer's font is Latin only and fails on Arabic; other text is left out of the picture (the link keeps the full title). */
function plain(s: string, max: number) {
  const t = s.normalize('NFC').replace(/[^\p{Script=Latin}0-9 .,'’“”"!?&#()|/:;+\-–—]/gu, ' ').replace(/\s+/g, ' ').trim();
  if ((t.match(/\p{L}/gu) ?? []).length < 3) return '';
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get('kind'), id = req.nextUrl.searchParams.get('id') ?? '';
  let title = '', by = '', label = '', sources: string[] = [];
  try {
    if (kind === 'video') { const v = await getVideo(id); if (v) { title = v.title; by = v.creator; label = 'Vote: video of the month'; sources = ['maxresdefault', 'hqdefault'].map(n => `https://i.ytimg.com/vi/${v.videoId}/${n}.jpg`); } }
    if (kind === 'catch') { const c = await getCatch(id); if (c) { title = catchName(c); by = c.angler; label = c.open ? 'Vote: catch of the month' : 'UAEAngler catch'; sources = [c.photo]; } }
  } catch { return new Response('Unavailable', { status: 503 }); }
  if (!title) return new Response('Not found', { status: 404 });
  let photo: string | null = null;
  for (const s of sources) { photo = await loadPhoto(s); if (photo) break; }
  const name = plain(title, photo ? 90 : 120) || (kind === 'video' ? 'A UAE fishing film' : 'A UAE catch'), creator = plain(by, 50);
  const image = new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', backgroundColor: '#112f3d', color: '#fff' }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture */}
      {photo && <img src={photo} width={620} height={630} style={{ objectFit: 'cover' }} />}
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, padding: 56 }}>
        <div style={{ fontSize: 26, color: '#e3c37a' }}>{label}</div>
        <div style={{ fontSize: photo ? 46 : 64, lineHeight: 1.15, marginTop: 20 }}>{name}</div>
        {creator ? <div style={{ fontSize: 28, color: '#b9dcd4', marginTop: 20 }}>{creator}</div> : null}
        <div style={{ fontSize: 26, marginTop: 44 }}>uaeangler.com</div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
  // Rendered here, not while streaming, so a failure becomes the site's standard picture.
  try {
    // Chat apps skip large previews, so send a compact JPEG rather than the renderer's PNG.
    const png = Buffer.from(await image.arrayBuffer());
    const jpeg = await sharp(png).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300, s-maxage=3600' } });
  } catch (e) {
    console.error('[og vote]', e instanceof Error ? e.message : 'render failed');
    return Response.redirect('https://uaeangler.com/api/og?v=2', 302);
  }
}
