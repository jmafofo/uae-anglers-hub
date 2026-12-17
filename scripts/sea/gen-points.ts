// Regenerates scripts/sea/points.json from the guide's visible spots:
//   npx tsx scripts/sea/gen-points.ts
import { writeFileSync } from 'node:fs';
import { fishingSpots } from '../../lib/spots';
const pts = fishingSpots.map(s => ({ spot: s.slug, lat: s.latitude, lon: s.longitude }));
writeFileSync(new URL('./points.json', import.meta.url), JSON.stringify(pts, null, 1) + '\n');
console.log(pts.length, 'points');
