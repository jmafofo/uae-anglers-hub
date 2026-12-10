import { SITE_URL } from '@/lib/seo';

/** A WhatsApp link that opens a chat picker with the message and link filled in. */
export const whatsappLink = (text: string, url: string) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;

export type ShareKind = 'video' | 'catch';
export const votePath = (kind: ShareKind, id: string) => `/${kind === 'video' ? 'videos' : 'catch-of-the-month'}/${id}`;
/** What people send. "my" only when it really is theirs. */
export function shareMessage(kind: ShareKind, id: string, name: string, by: string, mine: boolean) {
  const url = `${SITE_URL}${votePath(kind, id)}`;
  const text = mine ? `Vote for my ${kind} on UAEAngler: ${name}` : `Vote for ${name} by ${by} on UAEAngler`;
  return { url, text, whatsapp: whatsappLink(text, url) };
}
