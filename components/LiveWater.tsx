'use client';

import { useEffect, useRef, useState } from 'react';

export type Clip = { src: string; poster: string };

// Every clip is real footage. Add new ones here; they need a poster frame beside them.
export const UNDERWATER: Clip[] = [
  { src: '/videos/hero-fish-school.mp4', poster: '/videos/hero-fish-school.jpg' },
  { src: '/videos/hero-reef-life.mp4', poster: '/videos/hero-reef-life.jpg' },
];
export const HERO_CLIPS: Clip[] = [...UNDERWATER, { src: '/videos/hero-golden-hour.mp4', poster: '/videos/hero-golden-hour.jpg' }];

const ROTATE_MS = 14000, RATE = 0.75, FADE_MS = 2800;

/** Muted, slowed film that crossfades between clips. Reduced-motion and data-saver visitors get the still frame. */
export default function LiveWater({ clips = UNDERWATER, children }: { clips?: Clip[]; children?: React.ReactNode }) {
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
    refs.current.forEach((video, i) => {
      if (!video) return;
      video.playbackRate = RATE;
      if (motionOk && visible && i === active) void video.play().catch(() => {});
      else video.pause();
    });
  }, [motionOk, visible, active]);
  useEffect(() => {
    if (!motionOk || !visible || clips.length < 2) return;
    const timer = window.setInterval(() => { if (!document.hidden) setActive(i => (i + 1) % clips.length); }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [motionOk, visible, clips.length]);

  return (
    <div ref={box} className="absolute inset-0 isolate overflow-hidden bg-[#0f5d86]" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={clips[0].poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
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
