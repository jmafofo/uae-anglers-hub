/** Harbours that fishing trips leave from. These are places, not businesses: operators are named only once they register. */
export type Marina = { slug: string; name: string; emirate: string; coast: 'Persian Gulf' | 'Gulf of Oman'; photo: string; alt: string; /** Said plainly when the picture is not the marina itself. */ caption: string; fish: string[]; styles: string };

export const MARINAS: Marina[] = [
  { slug: 'dubai-marina-charters', name: 'Dubai Marina', emirate: 'Dubai', coast: 'Persian Gulf', photo: '/marinas/dubai-marina.jpg', alt: 'Boats moored at Dubai Marina', caption: 'Dubai Marina', fish: ['Barracuda', 'Queenfish', 'Trevally', 'Kingfish', 'Hammour'], styles: 'Inshore and offshore' },
  { slug: 'abu-dhabi-offshore', name: 'Al Bateen Marina', emirate: 'Abu Dhabi', coast: 'Persian Gulf', photo: '/marinas/al-bateen-marina.jpg', alt: 'Boats moored at Al Bateen Marina', caption: 'Al Bateen Marina', fish: ['Hammour', 'Shari (Spangled Emperor)', 'Golden Trevally', 'Cobia', 'Zubaidi'], styles: 'Reef and bottom fishing' },
  { slug: 'al-hamra-rak', name: 'Al Hamra Marina', emirate: 'Ras Al Khaimah', coast: 'Persian Gulf', photo: '/marinas/ras-al-khaimah.jpg', alt: 'Boats moored off the Ras Al Khaimah corniche', caption: 'Boats on the Ras Al Khaimah corniche', fish: ['Kingfish', 'Cobia', 'Amberjack', 'Barracuda', 'Sailfish', 'Yellowfin Tuna'], styles: 'Trolling and jigging' },
  { slug: 'fujairah-marine-club', name: 'Fujairah Marina', emirate: 'Fujairah', coast: 'Gulf of Oman', photo: '/marinas/fujairah-marina.jpg', alt: 'Boats moored at Fujairah marina', caption: 'Fujairah Marina', fish: ['Dorado (Mahi-Mahi)', 'Sailfish', 'Yellowfin Tuna', 'Amberjack', 'Kingfish', 'Striped Marlin'], styles: 'Offshore and trolling' },
  { slug: 'dibba-charter', name: 'Dibba fishing harbour', emirate: 'Fujairah', coast: 'Gulf of Oman', photo: '/marinas/dibba.jpg', alt: 'Small boats at anchor at Dibba', caption: 'Dibba fishing harbour', fish: ['Dorado', 'Yellowfin Tuna', 'Wahoo', 'Sailfish', 'Giant Trevally', 'Longtail Tuna'], styles: 'Pelagic trolling and live bait' },
  { slug: 'khor-fakkan', name: 'Khor Fakkan harbour', emirate: 'Sharjah', coast: 'Gulf of Oman', photo: '/marinas/khor-fakkan.jpg', alt: 'Khor Fakkan port seen from a boat', caption: 'Khor Fakkan port, from a boat', fish: ['Hammour', 'Spangled Emperor', 'Snapper', 'Trevally', 'Barracuda'], styles: 'Reef and inshore' },
];

export const marinaBySlug = (slug: string) => MARINAS.find(m => m.slug === slug);

// Rows in the charters table that stand for a marina, not a registered operator.
const PLACEHOLDERS = new Set(MARINAS.map(m => m.slug));
export const isRegistered = (row: { slug: string }) => !PLACEHOLDERS.has(row.slug);
export const PLACEHOLDER_FILTER = `(${[...PLACEHOLDERS].join(',')})`;

export const REGISTER_HREF = '/advertise#charters';
