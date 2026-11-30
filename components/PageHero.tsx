import Image from 'next/image';
import LiveWater, { STRIP_CLIPS } from './LiveWater';

type Props = {
  eyebrow: string; title: React.ReactNode; intro?: React.ReactNode; children?: React.ReactNode;
  photo?: { src: string; alt: string; caption?: string; position?: string };
  /** A full-width strip of underwater film above the words, in place of a photo. */
  film?: boolean;
};

/** Page opening: words on the left, one large real photograph (or film) bleeding off the right edge. */
export default function PageHero({ eyebrow, title, intro, children, photo, film }: Props) {
  if (film) return (
    <header className="border-b border-slate-200 bg-[#f1f6f5] pt-14">
      <div className="relative h-[clamp(170px,11.5vw,300px)] w-full"><LiveWater clips={STRIP_CLIPS} /></div>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-12">
        <p className="coastal-eyebrow">{eyebrow}</p>
        <h1 className="coastal-display mt-3 !text-[clamp(2.4rem,4.2vw,3.9rem)]">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{intro}</p>}
        {children && <div className="mt-7">{children}</div>}
      </div>
    </header>
  );
  return (
    <header className="overflow-hidden border-b border-slate-200 bg-[#f1f6f5] pt-14">
      <div className="grid lg:min-h-[440px] lg:grid-cols-2">
        <div className="order-2 flex items-center px-4 py-10 sm:px-6 lg:order-1 lg:py-16 lg:pl-[max(1.5rem,calc((100vw-1200px)/2))] lg:pr-14">
          <div className="max-w-xl">
            <p className="coastal-eyebrow">{eyebrow}</p>
            <h1 className="coastal-display mt-4 !text-[clamp(2.4rem,4.2vw,3.9rem)]">{title}</h1>
            {intro && <p className="mt-5 text-lg leading-relaxed text-slate-600">{intro}</p>}
            {children && <div className="mt-7">{children}</div>}
          </div>
        </div>
        <figure className="relative order-1 h-56 overflow-hidden bg-slate-200 sm:h-72 lg:order-2 lg:h-auto">
          {photo && <Image src={photo.src} alt={photo.alt} fill priority sizes="(max-width:1024px) 100vw, 50vw" className="object-cover" style={{ objectPosition: photo.position }} />}
          {photo?.caption && <figcaption className="absolute bottom-3 right-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-800">{photo.caption}</figcaption>}
        </figure>
      </div>
    </header>
  );
}
