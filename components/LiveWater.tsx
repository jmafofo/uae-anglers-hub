'use client';

import { useEffect, useRef, useState } from 'react';

export type Clip = { src: string; poster: string; rate?: number };

const clip = (name: string): Clip => ({ src: `/videos/${name}.mp4`, poster: `/videos/${name}.jpg` });

// Real footage under free licences only; each clip is credited on /species/photo-credits.
export const UNDERWATER: Clip[] = [clip('jacks-cruising'), clip('trevally'), clip('jack-school')];
export const HERO_CLIPS: Clip[] = [clip('jack-school'), clip('trevally'), clip('jacks-cruising')];
// Cut to 4:1 for the full-width strip, with the fish centred. Those at rate 1 are already slowed.
export const STRIP_CLIPS: Clip[] = [clip('band-school'), { ...clip('band-trevally'), rate: 1 }, { ...clip('band-jacks'), rate: 1 }];

const ROTATE_MS = 7000, RATE = 0.7, FADE_MS = 2200;

/** Muted, slowed film that crossfades between clips. Reduced-motion and data-saver visitors get the still frame. */
/** priority: the first picture on the page (home hero), fetched before everything else. */
export default function LiveWater({ clips = UNDERWATER, children, priority = false }: { clips?: Clip[]; children?: React.ReactNode; priority?: boolean }) {
  const [motionOk, setMotionOk] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const refs = useRef<Array<HTMLVideoElement | null>>([]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const update = () => setMotionOk(!query.matches && !saver);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!box.current) return;
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    const resting: number[] = [];
    refs.current.forEach((video, i) => {
      if (!video) return;
      video.playbackRate = clips[i].rate ?? RATE;
      if (motionOk && visible && i === active) { video.currentTime = 0; void video.play().catch(() => {}); }
      // Keep the outgoing clip moving until it has faded away.
      else if (visible) resting.push(window.setTimeout(() => video.pause(), FADE_MS));
      else video.pause();
    });
    return () => resting.forEach(id => window.clearTimeout(id));
  }, [motionOk, visible, active, clips]);
  useEffect(() => {
    if (!motionOk || !visible || clips.length < 2) return;
    const timer = window.setInterval(() => { if (!document.hidden) setActive(i => (i + 1) % clips.length); }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [motionOk, visible, clips.length]);

  return (
    <div ref={box} className="absolute inset-0 isolate overflow-hidden bg-[#0f5d86]" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={clips[0].poster} alt="" fetchPriority={priority ? 'high' : undefined} loading={priority ? 'eager' : 'lazy'} className="absolute inset-0 h-full w-full object-cover" />
      {motionOk && clips.map((clip, i) => (
        <video
          key={clip.src}
          ref={el => { refs.current[i] = el; }}
          className="absolute inset-0 h-full w-full object-cover transition-opacity ease-in-out"
          style={{ opacity: i === active ? 1 : 0, zIndex: i === active ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
          poster={clip.poster}
          preload={i === 0 ? 'auto' : 'none'}
          muted loop playsInline disablePictureInPicture
          src={clip.src}
        />
      ))}
      {children && <div className="pointer-events-none absolute inset-0 z-[2]">{children}</div>}
    </div>
  );
}
