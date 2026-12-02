import Image from 'next/image';
import Link from 'next/link';
import { Camera, MapPin, BookOpen, Smartphone } from 'lucide-react';

// Store pages for the Ocean Sentinel app. Leave a value empty and its button
// is hidden; the main button always opens the app's page on this site.
const APP_STORE_URL = '';
const GOOGLE_PLAY_URL = '';

const points = [
  { icon: Camera, text: 'Photograph a fish and get its name in seconds' },
  { icon: MapPin, text: 'Results matched to your stretch of UAE coast' },
  { icon: BookOpen, text: 'Catches saved to the same account as the website' },
];

export function OceanSentinelBand() {
  return <section aria-labelledby="ocean-sentinel-heading" className="coastal-wrap coastal-section">
    <div className="grid overflow-hidden rounded-[2rem] border border-slate-200 bg-white lg:grid-cols-[1.05fr_1fr]">
      <div className="relative min-h-[260px] bg-slate-100">
        <Image src="/fish-species/commons/hammour.jpg" alt="Orange-spotted grouper, known locally as hammour" fill sizes="(max-width:1024px) 100vw, 50vw" className="object-cover" />
        <div className="absolute bottom-5 left-5 rounded-xl bg-white/95 px-4 py-3 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-teal-800">Identified</p>
          <p className="font-serif text-lg text-[#15313f]">Hammour</p>
          <p className="text-xs text-slate-500">Epinephelus coioides</p>
        </div>
      </div>
      <div className="p-8 sm:p-12">
        <p className="coastal-eyebrow">The Ocean Sentinel app</p>
        <h2 id="ocean-sentinel-heading" className="coastal-heading mt-4">Know the fish<br />in your hands.</h2>
        <p className="mt-5 max-w-md leading-relaxed text-slate-600">Our app for iPhone and Android. Identify your catch, log it to your UAEAngler account, and find your way to the spots.</p>
        <ul className="mt-6 space-y-3">{points.map(({ icon: Icon, text }) => <li key={text} className="flex items-start gap-3 text-sm text-slate-700"><Icon size={20} strokeWidth={1.5} className="mt-0.5 shrink-0 text-teal-800" />{text}</li>)}</ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/ocean-sentinel" className="coastal-button"><Smartphone size={18} />Get Ocean Sentinel</Link>
          {APP_STORE_URL && <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-[#15313f] hover:bg-slate-50">App Store</a>}
          {GOOGLE_PLAY_URL && <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-[#15313f] hover:bg-slate-50">Google Play</a>}
        </div>
        <p className="mt-4 text-xs text-slate-500">Free to use, with 5 identifications a day · AED 39 a year for unlimited</p>
      </div>
    </div>
  </section>;
}
