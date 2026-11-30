import original from './species-photos.json';
import habitat from './species-habitat-photos.json';
import commons from './commons-credits.json';

export const habitatPhotoCredits: Record<string, { src: string; author: string; license: string; licenseUrl: string; source: string; caption: string }> = habitat;
// Shown only when we hold a recorded free licence and credit for the file.
const licensed = new Set([...Object.values(commons), ...Object.values(habitat)].map(c => c.src));
const photos: Record<string, string[]> = Object.fromEntries(Object.entries(original as Record<string, string[]>)
  .map(([slug, paths]): [string, string[]] => [slug, paths.filter(path => licensed.has(path))])
  .filter(([, paths]) => paths.length > 0));
for (const [slug, photo] of Object.entries(habitat)) photos[slug] = [photo.src];
export default photos;
