import Image from 'next/image';
import Link from 'next/link';
import LiveWater, { STRIP_CLIPS } from './LiveWater';

type Props = {
  eyebrow: string; title: React.ReactNode; intro?: React.ReactNode; children?: React.ReactNode;
  /** A wide photograph cut to 4:1 (public/strips), credited on /species/photo-credits. */
  photo?: { src: string; alt: string; caption: string };
  /** Underwater film in place of a photograph. */
  film?: boolean;
  /** Line the words up with a `coastal-wrap` page body. */
  wide?: boolean;
};

/** Page opening: a full-width strip of real film or photography under the menu, with the words beneath it. */
export default function PageHero({ eyebrow, title, intro, children, photo, film, wide }: Props) {
  return (
    <header className="border-b border-slate-200 bg-[#f1f6f5] pt-14">
      <div className="relative h-[clamp(170px,11.5vw,300px)] w-full overflow-hidden bg-slate-200">
        {film && <LiveWater clips={STRIP_CLIPS} />}
        {photo && <Image src={photo.src} alt={photo.alt} fill priority quality={75} sizes="(max-width:700px) 700px, 100vw" className="object-cover" />}
        {photo && <Link href="/species/photo-credits" className="absolute bottom-3 right-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-800 hover:text-[#174e47]" title="Photo credits">{photo.caption}</Link>}
      </div>
      <div className={`${wide ? 'coastal-wrap' : 'mx-auto max-w-6xl px-4 sm:px-6'} py-10 lg:py-12`}>
        <p className="coastal-eyebrow">{eyebrow}</p>
        <h1 className="coastal-display mt-3 !text-[clamp(2.4rem,4.2vw,3.9rem)]">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{intro}</p>}
        {children && <div className="mt-7">{children}</div>}
      </div>
    </header>
  );
}
