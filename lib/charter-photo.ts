import { getSpotBySlug, type FishingSpot } from './spots';

type Charter = { slug: string; emirate: string | null; location: string | null };
const HARBOUR: Record<string, string> = {
  'fujairah-marine-club': 'fujairah-marine-club', 'dibba-charter': 'dibba', 'khor-fakkan': 'khor-fakkan',
  'dubai-marina-charters': 'dubai-marina', 'abu-dhabi-offshore': 'mina-zayed', 'al-hamra-rak': 'al-hamra-marina',
};
/** The harbour the trip leaves from: shown when an operator has not supplied photos of their own boat. */
export function charterHarbour(c: Charter): FishingSpot | undefined {
  return HARBOUR[c.slug] ? getSpotBySlug(HARBOUR[c.slug]) : undefined;
}
