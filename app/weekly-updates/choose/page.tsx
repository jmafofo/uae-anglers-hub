import type { Metadata } from 'next';
import Choose from './Choose';
export const metadata: Metadata = { title: 'Weekly update', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ u?: string | string[]; a?: string | string[] }> }) {
  const { u, a } = await searchParams;
  return <Choose token={typeof u === 'string' ? u : ''} want={a !== 'no'} />;
}
