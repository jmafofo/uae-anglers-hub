import Link from 'next/link';
import Image from 'next/image';
import { Mail, ShieldCheck, FlaskConical, Smartphone, Info, ChevronDown } from 'lucide-react';
import { fishingSpots } from '@/lib/spots';

const footerLinks = {
  Platform: [
    { href: '/', label: 'Home' },
    { href: '/about', label: 'About Us' },
    { href: '/community', label: 'Community Hub' },
    { href: '/feed', label: 'Following Feed' },
    { href: '/forum', label: 'Forum' },
    { href: '/community/messages', label: 'Messages' },
    { href: '/catches', label: 'Catch Feed' },
    { href: '/tournaments', label: 'Tournaments' },
    { href: '/shop', label: 'Tackle Shop' },
    { href: '/dealers/join', label: 'Sell as a Dealer' },
    { href: '/charters', label: 'Fishing Charters' },
    { href: '/suggestions', label: 'Suggestions' },
    { href: '/settings', label: 'Settings' },
  ],
  Explore: [
    { href: '/spots', label: 'Fishing Spots' },
    { href: '/species', label: 'Fish Species' },
    { href: '/beginners-guide', label: "Beginner's Guide" },
    { href: '/weather', label: 'Weather & Tides' },
    { href: '/regulations', label: 'Regulations' },
  ],
  'Legal & Trust': [
    { href: '/privacy-policy', label: 'Privacy Policy' },
    { href: '/species/photo-credits', label: 'Photo Credits' },
    { href: '/orders', label: 'Orders & trips' },
    { href: '/terms-of-service', label: 'Terms of Service' },
    { href: '/editorial-policy', label: 'Editorial Policy' },
    { href: '/conservation', label: 'Conservation' },
    { href: '/research', label: 'Research' },
    { href: '/ocean-sentinel', label: 'Ocean Sentinel App' },
  ],
  Connect: [
    { href: '/contact', label: 'Contact Us' },
    { href: '/assistant', label: 'AI Assistant' },
  ],
};

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#15313f] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-10 lg:grid-cols-5">

          {/* Brand column */}
          <div className="lg:col-span-1">
            <Link href="/" className="flex items-center gap-2 text-white font-bold text-base mb-4">
              <Image src="/logo-icon.png" width={32} height={32} alt="" className="rounded-lg bg-white/10 p-1" />
              <span className="text-lg font-semibold tracking-tight">UAE<span className="font-normal">Angler</span></span>
            </Link>
            <p className="text-slate-200 text-sm leading-relaxed mb-4">
              {fishingSpots.length} fishing spots, a species field guide, tackle, charters and
              an angling community across all seven emirates.
            </p>
            <p className="text-slate-300 text-sm leading-relaxed mb-4">
              Built by anglers for anglers, to help everyone fish
              responsibly and protect UAE waters.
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
            const list = <ul className="space-y-2.5">{links.map(({ href, label }) => <li key={href}><Link href={href} className="text-sm text-slate-200 transition-colors hover:text-white">{label}</Link></li>)}</ul>;
            return <div key={section}>
              <div className="hidden md:block"><h3 className="mb-4 text-sm font-semibold text-white">{section}</h3>{list}</div>
              <details className="group border-t border-white/15 pt-4 md:hidden"><summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">{section}<ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" /></summary><div className="pt-4">{list}</div></details>
            </div>;
          })}
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-slate-300 text-xs text-center sm:text-left">
            © {year} UAEAngler · https://uaeangler.com · All rights reserved
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-300">
            <Link href="/privacy-policy" className="hover:text-teal-200 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-teal-200 transition-colors">
              Terms of Service
            </Link>
            <Link href="/editorial-policy" className="hover:text-teal-200 transition-colors">
              Editorial Policy
            </Link>
            <Link href="/conservation" className="hover:text-teal-200 flex items-center gap-1 transition-colors">
              <ShieldCheck className="w-3.5 h-3.5" />
              Conservation
            </Link>
            <Link href="/research" className="hover:text-teal-200 flex items-center gap-1 transition-colors">
              <FlaskConical className="w-3.5 h-3.5" />
              Research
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
