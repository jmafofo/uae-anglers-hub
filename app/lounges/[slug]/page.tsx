import type { Metadata } from 'next';
import LoungeChatClient from './LoungeChatClient';

export const metadata: Metadata = {
  title: 'Lounge — UAE Anglers',
  // Live chat rooms: the same empty shell until signed in, so keep them out
  // of search (Google flagged them as duplicates of each other).
  robots: { index: false, follow: true },
};

export default async function LoungePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <LoungeChatClient slug={slug} />;
}
