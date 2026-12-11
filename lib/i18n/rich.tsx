import { Fragment, type ReactNode } from 'react';

/**
 * Renders a translated sentence that contains marked parts, such as
 *   "Rules change: <link>check the official list</link> before you go."
 * with rich('…', { link: chunk => <a href=…>{chunk}</a> }).
 * The whole sentence stays one phrase, so translators can move the link where their grammar needs it.
 */
export function rich(text: string, tags: Record<string, (chunk: string) => ReactNode>): ReactNode {
  const parts: ReactNode[] = [];
  const re = /<(\w+)>(.*?)<\/\1>/g;
  let last = 0; let m: RegExpExecArray | null; let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const render = tags[m[1]];
    parts.push(<Fragment key={i++}>{render ? render(m[2]) : m[2]}</Fragment>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
