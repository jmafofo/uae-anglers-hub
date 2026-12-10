'use client';
import ShareLinks from '@/components/ShareLinks';
import { shareMessage, type ShareKind } from '@/lib/share-vote';

export default function ShareVote({ kind, id, name, by, mine = false }: { kind: ShareKind; id: string; name: string; by: string; mine?: boolean }) {
  const { url, text } = shareMessage(kind, id, name, by, mine);
  return <ShareLinks text={text} url={url} label={mine ? `Vote for my ${kind}` : 'Share'} />;
}
