type T = (key: string, vars?: Record<string, string | number>) => string;

/** "Shore/Boat" → each part translated under spots.access_*, joined back with " / ". Unknown parts stay as written. */
export function accessLabel(t: T, accessType: string): string {
  return accessType.split('/').map(part => {
    const key = `spots.access_${part.trim().toLowerCase().replace(/[^a-z]+/g, '_')}`;
    const v = t(key);
    return v === key ? part.trim() : v;
  }).join(' / ');
}
