import LiveWater, { HERO_CLIPS } from './LiveWater';

/** Real fishing footage behind the homepage hero, veiled so the copy stays readable. */
export default function RealWaterBackdrop() {
  return (
    <LiveWater clips={HERO_CLIPS} priority>
      <div className="absolute inset-0 bg-white/30" />
      <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/60 lg:via-white/55 lg:to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#f5faf9] via-transparent to-transparent" />
    </LiveWater>
  );
}
