'use client';
import ShareLinks from '@/components/ShareLinks';
import { useT } from '@/components/I18nProvider';
import { shareMessage, type ShareKind } from '@/lib/share-vote';

export default function ShareVote({ kind, id, name, by, mine = false }: { kind: ShareKind; id: string; name: string; by: string; mine?: boolean }) {
  const { t } = useT();
  const { url } = shareMessage(kind, id, name, by, mine);
  const text = mine ? t(`videos.share_mine_${kind}`, { name }) : t('videos.share_other', { name, by });
  return <ShareLinks text={text} url={url} label={mine ? t(`videos.vote_mine_${kind}`) : t('share.label')} />;
}
