import Link from 'next/link';
import Image from 'next/image';
import { Mail, ShieldCheck, FlaskConical, Smartphone, Info, ChevronDown } from 'lucide-react';
import { fishingSpots } from '@/lib/spots';
import { getT } from '@/lib/i18n/server';

// Section names and labels are phrase keys, translated at render.
const footerLinks = {
  'footer.section_platform': [
    { href: '/', label: 'footer.home' },
    { href: '/about', label: 'footer.about' },
    { href: '/community', label: 'footer.community_hub' },
    { href: '/feed', label: 'footer.following_feed' },
    { href: '/forum', label: 'footer.forum' },
    { href: '/community/messages', label: 'footer.messages' },
    { href: '/catches', label: 'footer.catch_feed' },
    { href: '/tournaments', label: 'footer.tournaments' },
    { href: '/shop', label: 'footer.tackle_shop' },
    { href: '/dealers/join', label: 'footer.sell_dealer' },
    { href: '/charters', label: 'footer.charters' },
    { href: '/suggestions', label: 'footer.suggestions' },
    { href: '/settings', label: 'footer.settings' },
  ],
  'footer.section_explore': [
    { href: '/spots', label: 'footer.spots' },
    { href: '/species', label: 'footer.species' },
    { href: '/beginners-guide', label: 'footer.beginners_guide' },
    { href: '/weather', label: 'footer.weather' },
    { href: '/regulations', label: 'footer.regulations' },
  ],
  'footer.section_legal': [
    { href: '/privacy-policy', label: 'footer.privacy' },
    { href: '/species/photo-credits', label: 'footer.photo_credits' },
    { href: '/orders', label: 'footer.orders' },
    { href: '/terms-of-service', label: 'footer.terms' },
    { href: '/editorial-policy', label: 'footer.editorial' },
    { href: '/conservation', label: 'footer.conservation' },
    { href: '/research', label: 'footer.research' },
    { href: '/ocean-sentinel', label: 'footer.ocean_sentinel' },
  ],
  'footer.section_connect': [
    { href: '/contact', label: 'footer.contact' },
    { href: '/assistant', label: 'footer.assistant' },
  ],
};

export default async function Footer() {
  const { t, dir } = await getT();
  const year = new Date().getFullYear();

  return (
    <footer dir={dir} className="bg-[#15313f] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-10 lg:grid-cols-5">

          {/* Brand column */}
          <div className="lg:col-span-1">
            <Link href="/" className="flex items-center gap-2 text-white font-bold text-base mb-4">
              <Image src="/logo-icon.png" width={32} height={32} alt="" className="rounded-lg bg-white/10 p-1" />
              <span className="text-lg font-semibold tracking-tight">UAE<span className="font-normal">Angler</span></span>
            </Link>
            <p className="text-slate-200 text-sm leading-relaxed mb-4">
              {t('footer.blurb', { n: fishingSpots.length })}
            </p>
            <p className="text-slate-300 text-sm leading-relaxed mb-4">
              {t('footer.mission')}
            </p>

            <Link
              href="https://uaeangler.com"
              className="inline-flex items-center gap-1.5 text-teal-200 hover:text-teal-300 text-sm transition-colors mb-4"
            >
              <Info className="w-3.5 h-3.5" />
              https://uaeangler.com
            </Link>

            {/* Contact */}
            <a
              href="mailto:info@uaeangler.com"
              className="flex items-center gap-2 text-slate-200 hover:text-teal-200 text-sm transition-colors"
            >
              <Mail className="w-4 h-4" />
              info@uaeangler.com
            </a>
          </div>

          {Object.entries(footerLinks).map(([section, links]) => {
            const list = <ul className="space-y-2.5">{links.map(({ href, label }) => <li key={href}><Link href={href} className="text-sm text-slate-200 transition-colors hover:text-white">{t(label)}</Link></li>)}</ul>;
            return <div key={section}>
              <div className="hidden md:block"><h3 className="mb-4 text-sm font-semibold text-white">{t(section)}</h3>{list}</div>
              <details className="group border-t border-white/15 pt-4 md:hidden"><summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">{t(section)}<ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" /></summary><div className="pt-4">{list}</div></details>
            </div>;
          })}
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-slate-300 text-xs text-center sm:text-start">
            © {year} UAEAngler · https://uaeangler.com · {t('footer.rights')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-300">
            <Link href="/privacy-policy" className="hover:text-teal-200 transition-colors">
              {t('footer.privacy')}
            </Link>
            <Link href="/terms-of-service" className="hover:text-teal-200 transition-colors">
              {t('footer.terms')}
            </Link>
            <Link href="/editorial-policy" className="hover:text-teal-200 transition-colors">
              {t('footer.editorial')}
            </Link>
            <Link href="/conservation" className="hover:text-teal-200 flex items-center gap-1 transition-colors">
              <ShieldCheck className="w-3.5 h-3.5" />
              {t('footer.conservation')}
            </Link>
            <Link href="/research" className="hover:text-teal-200 flex items-center gap-1 transition-colors">
              <FlaskConical className="w-3.5 h-3.5" />
              {t('footer.research')}
            </Link>
            <Link href="/ocean-sentinel" className="hover:text-teal-200 flex items-center gap-1 transition-colors">
              <Smartphone className="w-3.5 h-3.5" />
              Ocean Sentinel
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
