import type { Metadata } from 'next';
import Unsubscribe from './Unsubscribe';
export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ u?: string | string[] }> }) {
  const { u } = await searchParams;
  return <Unsubscribe token={typeof u === 'string' ? u : ''} />;
}
