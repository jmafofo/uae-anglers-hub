export interface FishingSpot {
  id: string;
  name: string;
  slug: string;
  latitude: number;
  longitude: number;
  emirate: string;
  accessType: string;
  species: string[];
  access: string;
  bestTime: string;
  facilities: string[];
  description?: string;
  /** Added by anglers and approved; not part of the guide's original list. */
  community?: boolean;
  /** The angler's own photo of a spot they added. */
  photoUrl?: string | null;
  /** Where to leave the car, or launch a boat or kayak, when someone has marked it. */
  parking?: SpotAccessPoint | null;
  /** An angler's spot text in the other website languages. */
  translations?: Partial<Record<string, { description?: string; access?: string; bestTime?: string }>>;
}

export interface SpotAccessPoint { latitude: number; longitude: number; kind: 'parking' | 'launch' }

import localPhotos from './local-photos.json';
import dec2026 from './spots-dec2026.json';

// Pins found to be in the wrong place (checked against satellite imagery, 1 Dec 2026) whose true position is not yet
// confirmed. No directions or map pin until someone confirms them.
// al-jazeera-al-hamra-beach was re-pinned and checked on satellite imagery (17 Dec 2026).
// rak-offshore was inland (Hajar mountains); now an open-water fishing-area pin ~18 km off RAK city, checked on
// satellite imagery (17 Dec 2026). Its launch point stays Al Hamra marina.
// 17 Dec 2026 pin audit (every pin measured against satellite water; 17 re-pinned to the water's edge and checked on
// imagery, al-rams-beach included).
// fujairah-port-area re-pinned 18 Dec 2026 to the open beach south of the port's boat harbour (the user confirmed it).
// al-aryam-island re-pinned 18 Dec 2026: anglers' "Al Aryam" is the west end of Hameem Beach on the Al Selmiyyah side,
// facing the island (the user's local knowledge; point B checked on satellite).
// mangrove-village re-pinned 18 Dec 2026 to the Rabdan causeway the user marked (old text described the Eastern
// Mangroves, a no-fishing park).
// mina-zayed re-pinned 18 Dec 2026 to the dhow harbour quay (the user: port and shore edges near the city centre,
// unlike the rock seawall of mina-breakwater); its old photo shows the breakwater rocks, so it is shown as nearby.
const UNCONFIRMED = new Set<string>([]);
export const isConfirmed = (slug: string) => !UNCONFIRMED.has(slug);

/** A real photograph of this spot, if we have one. */
export function getSpotPhoto(slug: string): string | null {
  return (localPhotos as Record<string, string[]>)[slug]?.[0] ?? null;
}

// No free photo of the exact spot yet: one from close by, always labelled.
const NEARBY: Record<string, { src: string; place: string }> = {
  'flamingo-beach': { src: '/spot-photos/commons/flamingo-beach.jpg', place: 'Ras Al Khaimah Corniche' },
  'marbella-resort-area': { src: '/spot-photos/commons/marbella-resort-area.jpg', place: 'Sharjah Corniche' },
  'ajman-marina': { src: '/spot-photos/commons/ajman-corniche.jpg', place: 'Ajman Corniche' },
  'al-jazeera-al-hamra-beach': { src: '/spot-photos/commons/al-hamra-marina.jpg', place: 'Al Hamra Village' },
  'salam-corniche': { src: '/spot-photos/commons/marina-mall-island.jpg', place: 'Abu Dhabi Breakwater' },
  'mussafah-bridge': { src: '/spot-photos/al-aryam-island.jpg', place: 'Al Aryam Island' },
  // New spots (December 2026) until a free photo of the exact place is found.
  'kalba-suhaila-beach': { src: '/spot-photos/commons/khor-kalba.jpg', place: 'Kalba' },
  'al-lulayyah-beach-khor-fakkan': { src: '/spot-photos/commons/khor-fakkan.jpg', place: 'Khor Fakkan Beach' },
  'dibba-al-hisn-canal': { src: '/spot-photos/commons/dibba.jpg', place: 'Dibba' },
  'dibba-al-fujairah-akamiya-beach': { src: '/spot-photos/commons/dibba.jpg', place: 'Dibba' },
  'al-heera-beach': { src: '/spot-photos/commons/ajman-beach.jpg', place: 'Ajman Beach' },
  'rak-old-corniche-public-beach': { src: '/spot-photos/commons/flamingo-beach.jpg', place: 'Ras Al Khaimah Corniche' },
  'al-qawasim-corniche-creek': { src: '/spot-photos/commons/flamingo-beach.jpg', place: 'Ras Al Khaimah Corniche' },
  'abu-dhabi-corniche-fishing-sites': { src: '/spot-photos/commons/al-bateen.jpg', place: 'Al Bateen' },
  'jumeirah-3-sunset-mall-breakwaters': { src: '/spot-photos/commons/jumeirah-beach.jpg', place: 'Jumeirah Beach' },
  'al-sufouh-beach-breakwaters': { src: '/spot-photos/commons/umm-suqeim-beach.jpg', place: 'Umm Suqeim Beach' },
  'creek-park-dubai-creek': { src: '/spot-photos/dubai-creek-park.jpg', place: 'Dubai Creek' },
  'mina-zayed': { src: '/spot-photos/mina-zayed.jpg', place: 'Mina Breakwater' },
  'mirbah-qidfa-beach': { src: '/spot-photos/commons/khor-fakkan.jpg', place: 'Khor Fakkan' },
  'mirbah-south-wall': { src: '/spot-photos/commons/fujairah-port-area.jpg', place: 'Fujairah Port' },
  'banana-island-fujairah': { src: '/spot-photos/commons/fujairah-beaches.jpg', place: 'Fujairah Beaches' },
  'halah-1': { src: '/spot-photos/mina-zayed.jpg', place: 'Mina Breakwater' },
  'heart-island': { src: '/spot-photos/mina-zayed.jpg', place: 'Mina Breakwater' },
  'halah-4': { src: '/spot-photos/mina-zayed.jpg', place: 'Mina Breakwater' },
  'hudayriyat-island': { src: '/spot-photos/commons/al-bateen.jpg', place: 'Al Bateen' },
};
// Videos filmed at a spot, shown on its page (the creator's own uploads, with their go-ahead).
export type SpotVideo = { id: string; title: string; creator: string };
const ARYAM_HAMEEM: SpotVideo = { id: 'nYCxoMgX_Js', title: 'Al Aryam to Hameem | 8.6km stretch, 5 spots in 1 Day', creator: "The Angler's Tales" };
const SPOT_VIDEOS: Record<string, SpotVideo[]> = {
  'al-aryam-island': [ARYAM_HAMEEM],
  'hameem-beach': [ARYAM_HAMEEM],
  'halah-1': [{ id: 'hoWQmuW_kwE', title: 'Eating ONLY what we catch challenge | Al Halah Island, Abu Dhabi', creator: "The Angler's Tales" }],
  'halah-4': [{ id: 'vAh82lIEQPQ', title: 'Catch and cook challenge and this happens | Al Hala 4', creator: "The Angler's Tales" }],
  'heart-island': [{ id: 'QdRKyE-PvGE', title: 'Islands of Abu Dhabi | Catch and cook on Heart Island', creator: "The Angler's Tales" }],
};
export const getSpotVideos = (slug: string): SpotVideo[] => SPOT_VIDEOS[slug] ?? [];

export function getNearbyPhoto(slug: string): { src: string; place: string } | null {
  return NEARBY[slug] ?? null;
}

/**
 * Returns all local photos for a spot (for gallery use on detail page).
 * Returns empty array if no local photos exist.
 */
export function getSpotGallery(slug: string): string[] {
  return (localPhotos as Record<string, string[]>)[slug] ?? [];
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function joinList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function pickFrom<T>(items: T[], seed: string): T {
  return items[seed.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % items.length];
}

function decapitalize(text: string): string {
  if (!text) return text;
  return text[0].toLowerCase() + text.slice(1);
}

function cleanPhrase(text: string): string {
  return decapitalize(text.trim().replace(/[.!?]+$/, ''));
}

/**
 * Generates a natural, 150-250 word description for a fishing spot based on its
 * attributes. The output is deterministic for a given spot and varies sentence
 * structure to avoid a mad-lib feel.
 */
export function generateSpotDescription(spot: FishingSpot): string {
  const speciesList = joinList(spot.species.slice(0, 6));
  const facilitiesList = joinList(spot.facilities.slice(0, 4));
  const access = cleanPhrase(spot.access);
  const bestTime = cleanPhrase(spot.bestTime);
  const seed = spot.slug;

  const openings = [
    `${spot.name} is one of the more dependable fishing spots in ${spot.emirate}, offering anglers a mix of accessibility and variety.`,
    `Set along the ${spot.emirate} coastline, ${spot.name} is a practical choice for anglers who want straightforward access to productive water.`,
    `${spot.name} stands out as a solid ${spot.accessType.toLowerCase()} fishing option in ${spot.emirate}, with enough going for it to suit both short visits and longer sessions.`,
    `Anglers exploring ${spot.emirate} should keep ${spot.name} on their list, especially those looking for ${spot.accessType.toLowerCase()} fishing with decent facilities nearby.`,
  ];

  // Long researched access notes (permits, banned stretches) are shown in full under Access; don't paste them into prose.
  const accessStatements = spot.access.length > 90 ? [
    `Access is ${spot.accessType.toLowerCase()}; read the access and permit notes for this spot before you go.`,
  ] : [
    `Access is ${spot.accessType.toLowerCase()}: ${access}.`,
    `The spot is reached by ${spot.accessType.toLowerCase()} access, and ${access}.`,
    `Getting to the water is straightforward — ${access}, with ${spot.accessType.toLowerCase()} access.`,
    `You can fish here via ${spot.accessType.toLowerCase()} access; ${access}.`,
  ];

  const speciesStatements = [
    `Species commonly caught include ${speciesList}.`,
    `The water holds a mix of fish, including ${speciesList}.`,
    `Target ${speciesList} here, depending on season and tide.`,
    `Anglers regularly report ${speciesList}.`,
  ];

  const timeStatements = [
    `Timing matters: ${bestTime}.`,
    `Plan to fish ${bestTime} for the best results.`,
    `The most productive windows are usually ${bestTime}.`,
    `Local anglers tend to focus on ${bestTime}.`,
  ];

  const facilityStatements = [
    `Facilities include ${facilitiesList}.`,
    `You will find ${facilitiesList} available.`,
    `Useful amenities nearby include ${facilitiesList}.`,
    `The area provides ${facilitiesList}.`,
  ];

  const conditionsStatements = [
    'Wind direction and tide stage often matter more than time of day, so plan a flexible session if possible.',
    'Look for colour changes, rips, and bait activity on the surface, as these are reliable signs of where fish are feeding.',
    'Water clarity can change quickly here, so having both natural and bright lure colours on hand is sensible.',
    'A moving tide usually produces better than slack water, and early light is often the most productive part of the day.',
  ];

  const tackleStatements = [
    'A mixed box of lures, soft plastics, and bait rigs will cover most situations you are likely to encounter.',
    'Live bait, fresh cut bait, and a selection of jigs all have their place here depending on the target species.',
    'Start with a versatile setup and adjust leader strength once you see what size fish are active.',
    'Local bait shops can point you toward what is working, but carrying a few proven lure patterns is always wise.',
  ];

  const approachStatements = [
    'Arrive early to secure the best position, particularly on weekends when popular spots attract more anglers.',
    'Evening sessions can be surprisingly productive as predators move closer to shore to feed under lower light.',
    'Keep an eye out for local regulations, as some areas have seasonal closures or gear restrictions.',
    'Pairing up with a local angler or charter can shorten the learning curve and improve results on the first visit.',
  ];

  const observationStatements = [
    'Watch for birds working the surface, as they are a strong indicator of bait schools and feeding fish below.',
    'Subtle structure such as drop-offs, channels, and rocky outcrops often hold more fish than open sand.',
    'After a strong wind, water clarity can take a day or two to recover, so adjust your expectations accordingly.',
    'A quiet approach and minimal noise on the rocks or deck will keep fish from spooking in shallow water.',
  ];

  const accessTypeNotes: Record<string, string> = {
    'Shore/Bridge': 'Bridge fishing works best when you can cast into deeper channels or around structure below.',
    'Shore/Boat': 'You can fish from the shore or arrange a boat to reach better structure further out.',
    'Shore/Kayak': 'A kayak opens up more water, but shore casting is still productive from accessible points.',
    'Shore': 'This is a straightforward shore spot where covering ground and reading the tide will improve your results.',
    'Shore/Camping': 'Many anglers camp overnight, making this a good choice for extended sessions under the stars.',
    'Shore/Breakwater': 'The breakwater creates current breaks and structure that hold fish at different stages of the tide.',
    'Shore/Marina': 'Marina walls and nearby jetties often hold fish, especially after dark when lights attract bait.',
    'Shore/Port': 'Port areas can be productive but require awareness of vessel traffic and any access restrictions.',
    'Shore/Bay': 'Bays offer protection from wind and swell, making this a reliable option when the open coast is rough.',
    'Shore/Historical': 'The surrounding area has historical character, and the fishing has supported local communities for generations.',
    'Shore/Fishing Village': 'The local fishing community is a useful source of recent reports and the best bait options.',
    'Shore/Artificial Island': 'The artificial structure creates habitat and current edges that can hold fish consistently.',
    'Shore/Boat Charter': 'Charter boats can take you to reefs and wrecks that are hard to reach from shore.',
    'Freshwater': 'Freshwater tactics work well here, with bait and light lures both producing results.',
    'Tidal Inlet': 'Tidal inlets concentrate bait and predator fish, so timing your visit with tide movement is key.',
    'Marina/Shore': 'Marina walls and nearby jetties often hold fish, especially after dark when lights attract bait.',
    'Marina/Deep Sea': 'Most serious fishing here is done by charter, with captains knowing the local reefs and offshore grounds.',
    'Lagoon/Mangrove': 'Mangrove roots and channels provide shelter for juvenile fish, which in turn attract larger predators.',
    'Lagoon/Family': 'This is a beginner-friendly area where families can fish safely close to amenities.',
    'Mangrove/Flats': 'Flats fishing demands stealth and a good eye for moving fish, especially on calm mornings.',
    'Deep Sea': 'Deep sea fishing here typically requires a boat and local knowledge of seasonal fish movements.',
    'Deep Sea/Offshore': 'Offshore trips target bigger pelagic species, and conditions can change quickly away from land.',
  };

  const emirateNotes: Record<string, string> = {
    'Dubai': `Dubai's coastline is heavily developed, so accessible public spots like this one are worth using.`,
    'Abu Dhabi': `Abu Dhabi's shoreline includes some of the UAE's quieter beaches and islands, which helps keep fishing pressure lower in places like this.`,
    'Sharjah': `Sharjah's coast tends to see less pressure than Dubai's, which can improve your chances on the right day.`,
    'Ajman': `Ajman's compact coastline punches above its weight for accessible shore and mangrove fishing.`,
    'Umm Al Quwain': `UAQ's more relaxed coastline is a good alternative when busier emirates are crowded.`,
    'Ras Al Khaimah': `RAK offers a blend of shore, reef, and offshore options, and this spot fits well into a coastal fishing plan.`,
    'Fujairah': `Fujairah's east coast location on the Gulf of Oman brings different currents and species compared with the Arabian Gulf side.`,
  };

  const closingTips = [
    'Bring a range of lure sizes and check local tide charts before you go.',
    'It is worth scouting the area at low tide to identify channels and structure before fishing the incoming water.',
    'Respect any posted rules, keep the area clean, and be prepared to move if the bite is slow.',
    'A medium-heavy spinning setup covers most situations here, and live bait often outperforms lures at dawn.',
  ];

  const sentences = [
    pickFrom(openings, seed),
    pickFrom(accessStatements, seed),
    accessTypeNotes[spot.accessType] ?? '',
    pickFrom(speciesStatements, seed),
    pickFrom(timeStatements, seed),
    pickFrom(facilityStatements, seed),
    pickFrom(conditionsStatements, seed),
    pickFrom(tackleStatements, seed),
    pickFrom(approachStatements, seed),
    pickFrom(observationStatements, seed),
    emirateNotes[spot.emirate] ?? '',
    pickFrom(closingTips, seed),
  ].filter(Boolean);

  return sentences.join(' ');
}

/**
 * Generates a concise, natural-sounding paragraph of tackle- and bait-specific
 * fishing advice for a spot. Output is deterministic and stays between 80 and
 * 150 words.
 */
// Spot-specific tips where the generic template would give the wrong advice.
const HAMEEM_TIP = (name: string) => `At ${name}, travel light and keep moving along the beach. A 2500-size spinning reel on a light 6.5–7 ft rod, 20 lb braid and a 25 lb fluorocarbon leader is enough for queenfish and needlefish. Cast small swimbaits or metals of about 5 to 7 g wherever gizzard shad and minnows are breaking the surface, and retrieve fast. For hamour and other bottom fish, fish cut bait or squid near the drop-off at dawn and dusk. If you camp overnight, bring a headlamp, plenty of water and a cooler, keep noise low, and leave the beach cleaner than you found it.`;
const ISLAND_BOAT_TIP = (name: string) => `Getting to ${name} takes a boat, so plan the trip around the tide: arrive an hour or two before it turns and fish the moving water. A 3000–4000 spinning reel on a 7–8 ft rod with 20–30 lb braid and a 40 lb leader covers most of what you will meet. Cast metal lures, stickbaits and poppers across the current for queenfish, trevally and kingfish, and fish cut bait or squid on the bottom near drop-offs for hamour and snapper. There is no shade or water on the island, so carry plenty of both, keep an eye on the wind, and take all rubbish and line home.`;
const TIP_OVERRIDES: Record<string, (name: string) => string> = {
  'al-aryam-island': HAMEEM_TIP, 'hameem-beach': HAMEEM_TIP,
  'halah-1': ISLAND_BOAT_TIP, 'halah-4': ISLAND_BOAT_TIP, 'heart-island': ISLAND_BOAT_TIP,
  'hudayriyat-island': (name) => `Around ${name}, the channel between the island and the city does the work: fish it while the tide is running, early in the morning or in the evening. From a boat, drift the channel edges with soft plastics or cut bait, and cast metal lures where bait fish break the surface for queenfish and trevally. A 3000-size spinning reel on a 7 ft rod with 15–20 lb braid and a 25 lb leader is enough. From the shore, stick to places where signs allow fishing, such as the designated Al Bateen sites across the water, and watch out for boat traffic.`,
  'dalma-island': (name) => `On ${name}, fish cut bait, squid or shrimp close to the rocks at dawn and dusk for hamour and emperor, using a 4000-size reel, 30 lb braid and a 40 lb leader so you can pull fish away from the rocks. Cast metal lures and stickbaits along the beaches for queenfish at first and last light. From a boat, deeper water off the island holds cobia and kingfish: troll or jig over drop-offs. The cooler months, October to April, are the most comfortable. Bring spare tackle, because shops on the island are small.`,
};

export function getSpotFishingTips(spot: FishingSpot): string {
  const override = TIP_OVERRIDES[spot.slug];
  if (override) return override(spot.name);
  const species = joinList(spot.species.slice(0, 4));
  const best = cleanPhrase(spot.bestTime).toLowerCase();
  const access = spot.accessType.toLowerCase();

  if (access.includes('deep sea') || access.includes('offshore')) {
    return `For ${spot.name}, book a reputable charter with an experienced crew and fish ${best}. Troll rigged ballyhoo, diving plugs, or skirted lures over reefs and offshore structure for ${species}. Use conventional or heavy spinning gear with 40–60 lb leader to handle powerful runs from tuna, sailfish, and kingfish. Watch for birds, current breaks, and bait schools on the sounder, and keep live bait such as slimies or garfish ready for early morning bites. Confirm local regulations and recent reports in ${spot.emirate} before heading out.`;
  }

  if (access.includes('mangrove') || access.includes('flats')) {
    return `Fish the mangroves and shallow flats of ${spot.name} with a stealthy approach during ${best}. A light 7–9 ft spinning rod, 10–15 lb braid, and a short fluorocarbon leader let you place small jigheads, shrimp imitations, or live bait quietly near roots and channels. Target ${species}, and watch for wakes, tails, and bait movement. Polarized sunglasses are essential, and a kayak or wading shoes will open up more ground. Stay patient, keep noise low, and respect protected mangrove areas in ${spot.emirate}.`;
  }

  if (access.includes('kayak')) {
    return `From a kayak at ${spot.name}, you can reach channels and structure unreachable from shore. Launch early to fish ${best}, and use a medium 7–8 ft spinning setup with 10–20 lb braid. Small poppers, spoons, and weighted soft plastics work well for ${species}; add a live-bait rig if you can keep mullet or squid alive in a tube. Anchor up-current of likely spots, keep a low profile, and always wear a PFD. Check wind and tide forecasts for ${spot.emirate} before paddling out.`;
  }

  if (access.includes('freshwater')) {
    return `At ${spot.name}, light freshwater tackle is the way to go. A 6–8 ft spinning rod with 4–8 lb monofilament or light braid will handle ${species}. Use float rigs with bread dough, corn, or worms for tilapia and carp, and small spinners or soft plastics for active predators. Fish ${best}, and focus on shaded margins, lilies, and drop-offs where fish hold during the heat. Keep baits still and be patient; light line and a subtle presentation usually win in ${spot.emirate}.`;
  }

  if (access.includes('tidal inlet')) {
    return `Tidal inlets like ${spot.name} fish best on a moving tide, so plan around ${best}. Use a medium 8–9 ft rod with 15–25 lb braid and enough weight to hold bottom in the run-out. Live mullet, cut fish, and crab baits will tempt ${species} holding in the channel edges and drop-offs. Cast up-current and let your bait sweep naturally through the strike zone. Keep an eye on tide charts, because a strong ebb can quickly change conditions in ${spot.emirate}.`;
  }

  if (access.includes('camping')) {
    return `Camping at ${spot.name} lets you fish the prime windows at ${best} without the long drive back. Set up a surf rod with 20–30 lb braid, a pulley or running ledger rig, and fresh cut bait or squid for ${species}. Bring a headlamp, extra water, and a cooler for your catch. Night sessions can be especially productive along this ${spot.emirate} beach, so keep noise low, follow local camping rules, and leave the shoreline cleaner than you found it.`;
  }

  if (access.includes('charter')) {
    return `Chartering from ${spot.name} is the easiest way to reach productive offshore water, especially around ${best}. Bring a medium-heavy spinning or conventional outfit with 30–50 lb leader, and let the crew set live baits, trolling spreads, or vertical jigs depending on what is working. Target ${species} around reefs, wrecks, and current lines. Listen to the captain's advice on where fish have been holding, and carry sun protection, seasickness tablets, and plenty of water for a comfortable day out of ${spot.emirate}.`;
  }

  if (access.includes('lagoon')) {
    return `The sheltered waters of ${spot.name} make it ideal for family fishing and lighter tackle. A 7–9 ft spinning rod with 10–20 lb braid, small jigheads, soft plastics, and live or peeled shrimp will tempt ${species}. Fish ${best} and work the channels, drop-offs, and mangrove edges where predators patrol. Keep casts accurate and noise to a minimum, especially in shallow areas, and always tidy up bait scraps and line to protect the lagoon environment in ${spot.emirate}.`;
  }

  if (access.includes('bridge') || access.includes('breakwater') || access.includes('marina') || access.includes('port')) {
    return `At ${spot.name}, focus your casts around pylons, walls, and current seams, especially ${best}. A medium-heavy 8–10 ft rod with 20–30 lb braid gives you the leverage to turn ${species} away from structure. Use weighted rigs with fresh cut bait, live shrimp, or squid, and keep a few glow jigs and stickbaits handy for night sessions. Fish the tide change when flow sweeps food past the structure, and always be aware of boat traffic and local regulations in ${spot.emirate}.`;
  }

  if (access.includes('boat')) {
    return `At ${spot.name}, you can fish from the shore or push out by boat to reach better structure. For shore work, use a 9–11 ft surf rod with 20–30 lb braid, metal slices, poppers, and bait rigs to cover ground for ${species}. If you launch a boat, focus on channels, reefs, and drop-offs, and drift or anchor with live bait such as mullet or squid. ${best} tends to be most productive, so plan accordingly and keep an eye on wind, tide, and any restrictions in ${spot.emirate}.`;
  }

  return `At ${spot.name}, a versatile shore setup will cover most sessions. Use a 9–11 ft surf or spinning rod with 15–25 lb braid, a shock leader, and a mix of metal spoons, poppers, soft plastics, and bait rigs. Fresh cut bait or live shrimp often tempts ${species} when lures go quiet. Fish ${best}, move along the beach to find channels and structure, and watch for bait activity and diving birds. Respect other anglers and local rules while fishing the ${spot.emirate} coastline.`;
}

const rawSpots = [
  { name: 'Al Garhoud Bridge', latitude: 25.23438, longitude: 55.33945, emirate: 'Dubai', accessType: 'Shore/Bridge', species: 'Barracuda, Milkfish, Tilapia, Striped Bass, Grouper, Sea Bream', access: 'Public - Under bridge', bestTime: 'Early morning, late evening', facilities: 'Parking, nearby restaurants' },
  { name: 'Al Maktoum Bridge', latitude: 25.2516, longitude: 55.31987, emirate: 'Dubai', accessType: 'Shore/Bridge', species: 'Catfish, Carp, Barracuda, Grouper', access: 'Public - Dedicated pier', bestTime: 'Early morning, late evening', facilities: 'Parking, dedicated fishing pier' },
  { name: 'Dubai Creek', latitude: 25.24537, longitude: 55.32603, emirate: 'Dubai', accessType: 'Shore/Boat', species: 'Barracuda, Bream, Sherri', access: 'Public', bestTime: 'Early morning, late afternoon, high tide', facilities: 'Multiple access points, boat rentals' },
  { name: 'Jumeirah Beach', latitude: 25.21551, longitude: 55.24744, emirate: 'Dubai', accessType: 'Shore/Kayak', species: 'Kingfish, Queenfish, Hammour, Barracuda, Sultan Ibrahim, Trevally', access: 'Public beach', bestTime: 'All day', facilities: 'Beach facilities, restaurants, water sports' },
  { name: 'The Palm Jumeirah', latitude: 25.1124, longitude: 55.139, emirate: 'Dubai', accessType: 'Shore/Boat', species: 'Snapper, Grouper, Trevally', access: 'Various points', bestTime: 'Night fishing recommended', facilities: 'Multiple access points' },
  { name: 'Jebel Ali Beach', latitude: 25.0157, longitude: 55.0207, emirate: 'Dubai', accessType: 'Shore', species: 'Kingfish, Barracuda, Snappers', access: 'Public', bestTime: 'All day, good for camping', facilities: 'Camping allowed, water sports' },
  { name: 'Dubai Marina', latitude: 25.07362, longitude: 55.13643, emirate: 'Dubai', accessType: 'Shore/Boat', species: 'Small fish, Barracuda', access: 'Public walkways', bestTime: 'Evening', facilities: 'Restaurants, yacht charters' },
  { name: 'Safa Park Lake', latitude: 25.1855, longitude: 55.2447, emirate: 'Dubai', accessType: 'Freshwater', species: 'Tilapia, Carp, Catfish, Bream', access: 'Public park (entry fee AED 4)', bestTime: 'All day', facilities: 'Park amenities, boat rentals' },
  { name: 'Al Seef District', latitude: 25.2607, longitude: 55.3091, emirate: 'Dubai', accessType: 'Shore/Marina', species: 'Tilapia, Kingfish, Sea Bass', access: 'Marina berths', bestTime: 'All day', facilities: 'Marina facilities, restaurants, heritage area' },
  { name: 'Umm Suqeim Beach', latitude: 25.14252, longitude: 55.18818, emirate: 'Dubai', accessType: 'Shore', species: 'Various species', access: 'Public', bestTime: 'Various', facilities: 'Beach amenities' },
  { name: 'Al Aryam Island', latitude: 24.2383, longitude: 54.288, emirate: 'Abu Dhabi', accessType: 'Shore/Camping', species: 'Queenfish, Needlefish, Hamour, Small fish', access: "Sandy shore at the west end of Hameem Beach, on the Al Selmiyyah side of the lagoon, facing Al Aryam Island across the water (anglers call the spot Al Aryam; it is on the mainland, not the island). It is the western end of the 8.6 km Hameem Beach stretch. A road runs to the water's edge. Open to anglers and campers. Keep clear of the fenced area with a helipad just south of the road, and obey any signs. Abu Dhabi recreational fishing licence (TAMM) required.", bestTime: 'Early morning, evening and overnight, on a moving tide', facilities: "Camping area, Road to the water's edge, Good for families" },
  { name: 'Mina Breakwater', latitude: 24.52808, longitude: 54.36262, emirate: 'Abu Dhabi', accessType: 'Shore/Breakwater', species: 'Queenfish, Trevally, Barracuda, Kingfish', access: 'Public', bestTime: '10AM onwards', facilities: 'Rock seawall, Open water for long casts' },
  { name: 'Marina Mall Island', latitude: 24.47676, longitude: 54.33013, emirate: 'Abu Dhabi', accessType: 'Shore', species: 'Shari (Ray fish)', access: 'Public', bestTime: 'All day', facilities: 'Mall nearby' },
  { name: 'Salam Corniche', latitude: 24.4425, longitude: 54.4085, emirate: 'Abu Dhabi', accessType: 'Shore', species: 'Mixed catches', access: 'Public - No tents allowed', bestTime: 'Day fishing', facilities: 'Corniche facilities' },
  { name: 'Mussafah Bridge', latitude: 24.357, longitude: 54.502, emirate: 'Abu Dhabi', accessType: 'Shore', species: 'Various', access: 'Check for restrictions', bestTime: 'Various', facilities: 'Limited' },
  { name: 'Al Bateen', latitude: 24.42775, longitude: 54.37429, emirate: 'Abu Dhabi', accessType: 'Shore/Beach', species: 'Various', access: 'Public', bestTime: 'Evening', facilities: 'Beach area' },
  { name: 'Mina Zayed', latitude: 24.5164, longitude: 54.3725, emirate: 'Abu Dhabi', accessType: 'Shore/Port', species: 'Trevally, Queenfish, Bream, Barracuda', access: "Flat quayside around the dhow harbour basin at Mina Zayed, between the Iranian Souk, Mina Plaza and the fish market, a short drive from the city centre. Level footing with parking along the quay, an easier choice than the rocks of Mina Breakwater. Give moored dhows, mooring lines and working boats plenty of room, and keep out of fenced port areas. This quay is not on Abu Dhabi Municipality's list of designated fishing sites, so obey any no-fishing signs. Recreational fishing licence (TAMM) required.", bestTime: 'Early morning and evening, on a moving tide', facilities: 'Flat quayside, Parking along the quay, Fish market and souks nearby' },
  { name: 'Al Khan Lagoon', latitude: 25.3202, longitude: 55.3644, emirate: 'Sharjah', accessType: 'Shore/Lagoon', species: 'Kingfish, Queenfish, Trevally, Cobia', access: 'Public - Very accessible', bestTime: 'All day', facilities: 'Natural surroundings' },
  { name: 'Al Hamriyah Port', latitude: 25.47409, longitude: 55.49514, emirate: 'Sharjah', accessType: 'Shore/Boat', species: 'Groupers, Kingfish, Snapper', access: 'Public', bestTime: 'All day', facilities: 'Port access, boat launches' },
  { name: 'Khor Kalba', latitude: 25.055, longitude: 56.355, emirate: 'Sharjah', accessType: 'Tidal Inlet', species: 'Snapper, Barracuda, Catfish', access: 'Public - Check tide charts', bestTime: 'Incoming tide', facilities: 'Mangrove area' },
  { name: 'Marbella Resort Area', latitude: 25.34186, longitude: 55.3837, emirate: 'Sharjah', accessType: 'Shore/Boat Charter', species: 'Kingfish, Deep sea species', access: 'Charter boats available', bestTime: 'September to April', facilities: 'Charter services, resort facilities' },
  { name: 'Sharjah Corniche', latitude: 25.3436, longitude: 55.382, emirate: 'Sharjah', accessType: 'Shore', species: 'Various', access: 'Public', bestTime: 'Evening', facilities: 'Corniche walkway' },
  { name: 'Ajman Marina', latitude: 25.422, longitude: 55.4465, emirate: 'Ajman', accessType: 'Marina/Shore', species: 'Various', access: 'Public - Luxury waterfront', bestTime: 'All day', facilities: 'Yacht club, dining, recreational activities' },
  { name: 'Ajman Corniche', latitude: 25.4193, longitude: 55.4383, emirate: 'Ajman', accessType: 'Shore', species: 'Small to medium fish', access: 'Public', bestTime: 'Various', facilities: 'Corniche facilities' },
  { name: 'Ajman Beach', latitude: 25.40506, longitude: 55.42754, emirate: 'Ajman', accessType: 'Shore', species: 'Various coastal species', access: 'Public', bestTime: 'Early morning, evening', facilities: 'Beach access' },
  { name: 'UAQ Coastline', latitude: 25.58092, longitude: 55.55533, emirate: 'Umm Al Quwain', accessType: 'Shore', species: 'Good variety', access: 'Public - No ban', bestTime: 'All day', facilities: 'Multiple access points' },
  { name: 'UAQ Lagoons', latitude: 25.55966, longitude: 55.56463, emirate: 'Umm Al Quwain', accessType: 'Lagoon/Mangrove', species: 'Various', access: 'Public', bestTime: 'Various', facilities: 'Natural areas' },
  { name: 'Al Hamra Marina', latitude: 25.69645, longitude: 55.7788, emirate: 'Ras Al Khaimah', accessType: 'Marina/Deep Sea', species: 'Kingfish, Barracuda, Snapper, Cobia, Amberjack, Sailfish, Yellowfin Tuna', access: 'Charter boats', bestTime: 'All year (peak: winter)', facilities: 'Professional charters, safety equipment' },
  { name: 'Al Marjan Island', latitude: 25.68321, longitude: 55.7433, emirate: 'Ras Al Khaimah', accessType: 'Shore/Artificial Island', species: 'Various reef species', access: 'Public', bestTime: 'Night fishing excellent', facilities: 'Hotels, beaches, turquoise waters' },
  { name: 'Al Jazeera Al Hamra Beach', latitude: 25.695, longitude: 55.815, emirate: 'Ras Al Khaimah', accessType: 'Shore/Historical', species: 'Grouper, Trevally, Queenfish, Snapper, Cobia', access: 'Public - Historic fishing village', bestTime: 'All day', facilities: 'Shallow waters, nearby reefs' },
  { name: 'Al Rams Beach', latitude: 25.8682, longitude: 56.003, emirate: 'Ras Al Khaimah', accessType: 'Shore', species: 'Various', access: 'Public', bestTime: 'Night fishing popular', facilities: 'Peaceful location' },
  { name: 'Mina Al Arab Lagoon', latitude: 25.7202, longitude: 55.83849, emirate: 'Ras Al Khaimah', accessType: 'Lagoon/Family', species: 'Rabbitfish, Small Barracuda, Emperor Fish', access: 'Public - Beginner friendly', bestTime: 'All day', facilities: 'Safe waters, mangroves' },
  { name: 'Dhayah Bay', latitude: 25.878, longitude: 56.051, emirate: 'Ras Al Khaimah', accessType: 'Deep Sea', species: 'Deep sea species', access: 'Charter boats', bestTime: 'Various', facilities: 'Deep sea access' },
  { name: 'Khor Al Beidah', latitude: 25.5967, longitude: 55.6389, emirate: 'Umm Al Quwain', accessType: 'Mangrove/Flats', species: 'Trevally, Mullet, Small Reef Fish', access: 'Public', bestTime: 'Various', facilities: 'Mangroves, shallow flats' },
  { name: 'RAK Offshore', latitude: 25.85, longitude: 55.8, emirate: 'Ras Al Khaimah', accessType: 'Deep Sea/Offshore', species: 'Sailfish, Tuna, Dorado, Giant Trevally, Sharks', access: 'Full-day charters only', bestTime: 'All year', facilities: 'Big-game fishing' },
  { name: 'Flamingo Beach', latitude: 25.7644, longitude: 55.9133, emirate: 'Ras Al Khaimah', accessType: 'Shore', species: 'Various coastal species', access: 'Public', bestTime: 'Various', facilities: 'Beach access' },
  { name: 'Fujairah Marine Club', latitude: 25.12637, longitude: 56.35767, emirate: 'Fujairah', accessType: 'Marina/Deep Sea', species: 'Dorado, Sailfish, Amberjack, Yellowfin Tuna, Trevally, Striped Marlin', access: 'Charter boats', bestTime: 'October to March', facilities: 'Full charter services' },
  { name: 'Fujairah Port Area', latitude: 25.16, longitude: 56.3578, emirate: 'Fujairah', accessType: 'Shore/Beach', species: 'Queenfish, Trevally, Barracuda, Emperor', access: "Open sandy beach just south of the boat harbour beside the Port of Fujairah, where the harbour's rock breakwater meets the shore. Fish from the beach; deep water is a short cast out. Keep out of the boat harbour, stay off the breakwater where signs prohibit it, and keep well away from the port fence. Check Fujairah's current recreational fishing rules and any signs before casting.", bestTime: 'Early morning and evening, on a moving tide', facilities: 'Open sandy beach, Rock breakwater alongside, Deep water close in' },
  { name: 'Dibba', latitude: 25.60686, longitude: 56.2895, emirate: 'Fujairah', accessType: 'Shore/Fishing Village', species: 'Various', access: 'Public - Major fishing hub', bestTime: 'Early morning (market opens 5 AM)', facilities: 'Live fish auctions, fishing village' },
  { name: 'Khor Fakkan', latitude: 25.335, longitude: 56.342, emirate: 'Fujairah', accessType: 'Shore/Bay', species: 'Various Gulf of Oman species', access: 'Public', bestTime: 'Various', facilities: 'Bay area, scenic location' },
  { name: 'Fujairah Beaches', latitude: 25.1236, longitude: 56.3355, emirate: 'Fujairah', accessType: 'Shore', species: 'Various', access: 'Multiple public beaches', bestTime: 'Various', facilities: 'Beach access along coast' },

  // Community additions
  { name: 'Hameem Beach', latitude: 24.240377, longitude: 54.306735, emirate: 'Abu Dhabi', accessType: 'Shore/Camping', species: 'Queenfish, Needlefish, Trevally, Barracuda, Hammour, Kingfish, Emperor Fish, Spangled Emperor, Cobia, Grouper, Bream', access: 'Public sandy beach on the Abu Dhabi coast.', bestTime: 'Early morning, evening and overnight — one of the best night fishing beaches in Abu Dhabi', facilities: 'Camping allowed, 8.6 km of sandy shoreline, Several spots along the beach road, Low fishing pressure' },
  { name: 'Mangrove Village', latitude: 24.38923, longitude: 54.4996, emirate: 'Abu Dhabi', accessType: 'Shore/Breakwater', species: 'Mullet, Trevally, Barracuda, Grouper, Sea Bass', access: "Rock causeway beside the Mangrove Village compound in Rabdan (near Bawabat Abu Dhabi), and the reclaimed sand island it leads to, on the channel facing Musaffah. Fish from the causeway rocks or the island's south-west corner. This shore is not on Abu Dhabi Municipality's list of designated fishing sites, so obey any no-fishing signs. Recreational fishing licence (TAMM) required.", bestTime: "Early morning and evening, on a moving tide", facilities: "Rock causeway, Open sand island, Channel water with tidal flow" },
  { name: 'Al Mamzah Beach', latitude: 25.326, longitude: 55.407, emirate: 'Dubai', accessType: 'Shore', species: 'Kingfish, Queenfish, Trevally, Barracuda, Bream, Sultan Ibrahim', access: 'Public beach park (small entry fee)', bestTime: 'Early morning, evening, good year-round', facilities: 'Beach park, parking, showers, nearby cafes, calm sheltered water' },
  { name: 'Al Zorah Nature Reserve', latitude: 25.422, longitude: 55.472, emirate: 'Ajman', accessType: 'Mangrove/Flats', species: 'Mullet, Trevally, Barracuda, Grouper, Sea Bass, Rabbitfish', access: 'Public - Kayak rentals available at reserve entrance', bestTime: 'Early morning, high tide for best results', facilities: 'Kayak rental, nature trails, flamingo colony, mangrove boardwalk' },
];

// December 2026 review: spots in places where shore fishing is banned or not on the emirate's permitted list
// are hidden (Dubai Municipality and Sharjah EPAA lists, protected areas, inland lakes); researched changes and
// new spots come from OpenStreetMap positions checked on satellite imagery, with sources kept in the research notes.
type SpotUpdate = Partial<Pick<FishingSpot, 'latitude' | 'longitude' | 'accessType' | 'access' | 'bestTime' | 'species' | 'parking'>>;
/** Guide spots taken down (fishing not permitted or unverified); their old database copies must stay hidden too. */
export const HIDDEN_SPOT_SLUGS: ReadonlySet<string> = new Set(dec2026.hidden);
const HIDDEN = HIDDEN_SPOT_SLUGS;
const updates = dec2026.updates as Record<string, SpotUpdate>;
const addedSpots = dec2026.new as (Omit<FishingSpot, 'id'>)[];

const baseSpots: FishingSpot[] = rawSpots.map((s, i) => {
  const species = s.species.split(',').map((sp) => sp.trim());
  const facilities = s.facilities.split(',').map((f) => f.trim());
  const spot: FishingSpot = {
    id: String(i + 1),
    name: s.name,
    slug: slugify(s.name),
    latitude: s.latitude,
    longitude: s.longitude,
    emirate: s.emirate,
    accessType: s.accessType,
    species,
    access: s.access,
    bestTime: s.bestTime,
    facilities,
  };
  const updated = { ...spot, ...updates[spot.slug] };
  return { ...updated, description: generateSpotDescription(updated) };
});

export const fishingSpots: FishingSpot[] = [
  ...baseSpots.filter(s => !HIDDEN.has(s.slug)),
  ...addedSpots.map((s, i) => ({ ...s, id: String(rawSpots.length + i + 1) })),
];

export const emirates = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'];

export function getSpotBySlug(slug: string): FishingSpot | undefined {
  return fishingSpots.find((s) => s.slug === slug);
}

export function getSpotsByEmirate(emirate: string): FishingSpot[] {
  return fishingSpots.filter((s) => s.emirate === emirate);
}
