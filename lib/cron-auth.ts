import { timingSafeEqual } from 'node:crypto';

export function isCronRequest(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !authorization?.startsWith('Bearer ')) return false;
  const given = Buffer.from(authorization.slice(7)), expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
