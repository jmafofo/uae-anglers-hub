import { Fragment } from 'react';

/** Renders a translated sentence that marks **bold words** and the {email} link, so word order can follow each language. */
export default function RichText({ text, boldClass = 'text-[#15313f]', linkClass = 'text-teal-800 hover:text-teal-800' }: { text: string; boldClass?: string; linkClass?: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\{email\})/g).filter(Boolean);
  return <>{parts.map((p, i) => p === '{email}'
    ? <a key={i} href="mailto:info@uaeangler.com" className={linkClass}>info@uaeangler.com</a>
    : p.startsWith('**') && p.endsWith('**') ? <strong key={i} className={boldClass}>{p.slice(2, -2)}</strong>
    : <Fragment key={i}>{p}</Fragment>)}</>;
}
