/**
 * GET /api/spots?lang=ar  (public)
 *
 * Every spot in the guide, the website's own and the ones anglers added,
 * with what a guide needs: how to get there, best time, facilities, species,
 * fishing tips and, when someone has marked it, where to park or launch.
 * Text is in the requested website language, English where not translated.
 * Spots whose exact position is still being checked come with
 * confirmed: false; apps must not give directions to them.
 * Ocean Sentinel loads this list and keeps a copy for when it is offline.
 */
import { NextRequest, NextResponse } from 'next/server';
import { allGuideSpots } from '@/lib/community-spots';
import { getSpotFishingTips, isConfirmed } from '@/lib/spots';
import { localizeSpot, localizeSpotTips } from '@/lib/i18n/content';
import { toLocale, translate } from '@/lib/i18n/config';
import { loadMessages, english } from '@/lib/i18n/messages';
import { accessLabel } from '@/lib/i18n/access';
import { isBoatSpot } from '@/lib/spot-guide';

export const revalidate = 600;

export async function GET(req: NextRequest) {
  const locale = toLocale(req.nextUrl.searchParams.get('lang'));
  const messages = await loadMessages(locale);
  const t = (key: string, vars?: Record<string, string | number>) => translate(messages, english, key, vars);
  const spots = await Promise.all((await allGuideSpots()).map(async s => {
    const text = await localizeSpot(s, locale);
    return {
      slug: s.slug,
      name: s.name,
      emirate: s.emirate,
      latitude: s.latitude,
      longitude: s.longitude,
      confirmed: s.community ? true : isConfirmed(s.slug),
      community: Boolean(s.community),
      access_type: s.accessType,
      access_label: accessLabel(t, s.accessType),
      by_boat: isBoatSpot(s.accessType),
      species: s.species,
      access: text.access,
      best_time: text.bestTime,
      facilities: text.facilities,
      description: text.description ?? '',
      tips: await localizeSpotTips(s.slug, getSpotFishingTips(s), locale),
      photo_url: s.photoUrl ?? null,
      parking: s.parking ?? null,
      url: `https://uaeangler.com/spots/${s.slug}`,
    };
  }));
  return NextResponse.json({ version: 1, locale, spots }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } });
}
