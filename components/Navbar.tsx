'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, X, Plus, ChevronDown, Compass, Users, CloudSun, Anchor, BookOpen, ShieldCheck, ShoppingBag, FlaskConical, Smartphone, Info, BadgeCheck, Newspaper, MessagesSquare, Store, Clapperboard, Trophy, Camera, Search, Download } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import NotificationsDropdown from './NotificationsDropdown';
import LocaleSwitcher from './LocaleSwitcher';
import { useT } from './I18nProvider';

// Labels are phrase keys, translated at render.
const primaryLinks = [
  { href: '/spots', label: 'nav.spots', icon: Compass },
  { href: '/species', label: 'nav.species', icon: BookOpen },
  { href: '/community', label: 'nav.feed', icon: Users },
  { href: '/weather', label: 'nav.weather', icon: CloudSun },
  { href: '/shop', label: 'nav.shop', icon: ShoppingBag },
  { href: '/charters', label: 'nav.charters', icon: Anchor },
  { href: '/lounges', label: 'nav.live_chat', icon: MessagesSquare },
];
const downloadsLink = { href: '/downloads', label: 'nav.downloads', icon: Download };
const moreLinks = [
  { href: '/clubs', label: 'nav.clubs', icon: Users },
  { href: '/videos', label: 'nav.video_of_month', icon: Clapperboard },
  { href: '/catch-of-the-month', label: 'nav.catch_of_month', icon: Trophy },
  { href: '/feed', label: 'nav.following_feed', icon: Newspaper },
  { href: '/beginners-guide', label: 'nav.beginners_guide', icon: BookOpen },
  { href: '/regulations', label: 'nav.regulations', icon: ShieldCheck },
  { href: '/conservation', label: 'nav.conservation', icon: ShieldCheck },
  { href: '/research', label: 'nav.research', icon: FlaskConical },
  { href: '/ocean-sentinel', label: 'nav.ocean_sentinel', icon: Smartphone },
  { href: '/about', label: 'nav.about', icon: Info },
  { href: '/dealers/join', label: 'nav.dealer', icon: Store },
  { href: '/advertise', label: 'nav.advertise', icon: BadgeCheck },
];
// Shown to admins only; every admin page and API checks the account again.
const adminLinks = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/dealers', label: 'Dealers' },
  { href: '/admin/videos', label: 'Videos' },
  { href: '/admin/moderation', label: 'Moderation' },
  { href: '/admin/contributions', label: 'Contributions' },
  { href: '/admin/banner-bids', label: 'Ad bids' },
  { href: '/admin/ads', label: 'Ads' },
  { href: '/admin/news', label: 'News' },
];

type Member = { id: string; email?: string };
type Profile = { display_name?: string; username?: string; is_admin?: boolean };
export default function Navbar() {
  const { t, dir, locale } = useT();
  // Languages whose words run long get a shorter bar: Live chat and Downloads move into Explore.
  const compact = !['en', 'ar', 'ur', 'fa', 'zh'].includes(locale);
  const barLinks = compact ? primaryLinks.filter(l => l.href !== '/lounges') : primaryLinks;
  const dropdownLinks = compact ? [primaryLinks.find(l => l.href === '/lounges')!, downloadsLink, ...moreLinks] : moreLinks;
  const pathname = usePathname();
  const [open, setOpen] = useState<'mobile' | 'more' | 'account' | null>(null);
  const [user, setUser] = useState<Member | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const moreToggle = useRef<HTMLButtonElement>(null);
  const accountToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sb = getSupabase();
    let active = true;
    let version = 0;
    async function update(member: Member | null) {
      const current = ++version;
      if (!active) return;
      setUser(member);
      setProfile(null);
      if (member) {
        const { data } = await sb.from('profiles').select('display_name, username, is_admin').eq('id', member.id).single();
        if (active && current === version) setProfile(data);
      }
    }
    const { data: listener } = sb.auth.onAuthStateChange((_event, session) => { void update(session?.user ?? null); });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) { if (!navRef.current?.contains(event.target as Node)) setOpen(null); }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(null);
        (open === 'mobile' ? mobileToggle : open === 'more' ? moreToggle : accountToggle).current?.focus();
      }
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', escape); };
  }, [open]);

  useEffect(() => {
    if (open !== 'mobile') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const menu = mobileRef.current;
    const focusable = menu?.querySelectorAll<HTMLElement>('a[href], button');
    focusable?.[0]?.focus();
    function trap(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !focusable?.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    menu?.addEventListener('keydown', trap);
    return () => { document.body.style.overflow = previousOverflow; menu?.removeEventListener('keydown', trap); };
  }, [open]);

  function active(href: string) { return pathname === href || pathname.startsWith(`${href}/`); }
  function close() { setOpen(null); }
  async function signOut() {
    const { error } = await getSupabase().auth.signOut();
    if (!error) { setUser(null); setProfile(null); close(); window.location.href = '/'; }
  }
  return <nav ref={navRef} dir={dir} className="coastal-nav fixed inset-x-0 top-0 z-50" aria-label={t('nav.main_aria')}>
    <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
      <Link href="/" onClick={close} className="flex shrink-0 items-center gap-2.5" aria-label={t('nav.home_aria')}><Image src="/logo-icon.png" width={34} height={34} alt="" className="rounded-lg bg-[#173744] p-1" priority /><span className="text-lg font-semibold tracking-tight text-[#173744]">UAE<span className="font-normal">Angler</span><span className="ms-1 text-teal-700">.</span></span></Link>
      <div className="hidden items-center gap-1 min-[1400px]:flex">{barLinks.map(link => <Link key={link.href} href={link.href} onClick={close} aria-current={active(link.href) ? 'page' : undefined} className="nav-link">{t(link.label)}</Link>)}
        <div className="relative"><button ref={moreToggle} className="nav-link" onClick={() => setOpen(open === 'more' ? null : 'more')} aria-expanded={open === 'more'} aria-controls="more-navigation">{t('nav.explore')} <ChevronDown size={14} /></button>{open === 'more' && <div id="more-navigation" className="absolute end-0 top-full mt-3 grid w-[480px] grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">{dropdownLinks.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={close} className="nav-link" aria-current={active(href) ? 'page' : undefined}><Icon size={16} />{t(label)}</Link>)}</div>}</div>
        {!compact && <Link href={downloadsLink.href} onClick={close} aria-current={active(downloadsLink.href) ? 'page' : undefined} className="nav-link">{t(downloadsLink.label)}</Link>}
      </div>
      <div className="flex items-center gap-3">
        <Link href="/search" onClick={close} aria-label={t('nav.search_aria')} className="flex h-10 w-10 items-center justify-center rounded-full text-[#526572] hover:bg-[#edf5f2] hover:text-[#205b52]"><Search size={19} strokeWidth={1.7} /></Link>
        <Link href="/log-catch" onClick={close} className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#23675e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#174e47] sm:flex"><Plus size={16} />{t('nav.log_catch')}</Link>
        <div className="hidden items-center gap-3 min-[1400px]:flex"><LocaleSwitcher />{user ? <><NotificationsDropdown /><div className="relative"><button ref={accountToggle} className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 text-sm font-semibold text-teal-900" aria-label={t('nav.account_aria')} aria-expanded={open === 'account'} aria-controls="account-menu" onClick={() => setOpen(open === 'account' ? null : 'account')}>{profile?.display_name?.[0]?.toUpperCase() ?? user.email?.[0]?.toUpperCase() ?? 'A'}</button>{open === 'account' && <div id="account-menu" className="absolute end-0 mt-3 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><Link href="/dashboard" onClick={close} className="nav-link">{t('nav.dashboard')}</Link>{profile?.username && <Link href={`/profile/${profile.username}`} onClick={close} className="nav-link">{t('nav.my_profile')}</Link>}<Link href="/community/messages" onClick={close} className="nav-link">{t('nav.messages')}</Link><Link href="/settings" onClick={close} className="nav-link">{t('nav.settings')}</Link>{profile?.is_admin && <div className="my-1 border-y border-slate-200 py-1"><p className="px-3 pt-1 text-xs font-semibold text-slate-600">Admin</p>{adminLinks.map(l => <Link key={l.href} href={l.href} onClick={close} className="nav-link">{l.label}</Link>)}</div>}<button onClick={signOut} className="nav-link w-full">{t('nav.sign_out')}</button></div>}</div></> : <Link href="/login" className="nav-link">{t('nav.sign_in')}</Link>}</div>
        <button ref={mobileToggle} className="flex h-10 w-10 items-center justify-center min-[1400px]:hidden" aria-label={t('nav.open_menu')} aria-expanded={open === 'mobile'} aria-controls="mobile-menu" onClick={() => setOpen(open === 'mobile' ? null : 'mobile')}><Menu size={22} /></button>
      </div>
    </div>
    {open === 'mobile' && <div ref={mobileRef} id="mobile-menu" role="dialog" aria-modal="true" aria-label={t('nav.menu_aria')} className="fixed inset-0 overflow-y-auto bg-white px-5 pb-8 pt-4 min-[1400px]:hidden"><div className="mb-5 flex items-center justify-between"><span className="text-lg font-semibold">{t('nav.explore_site')}</span><button onClick={() => { close(); mobileToggle.current?.focus(); }} aria-label={t('nav.close_menu')} className="p-3"><X size={22} /></button></div><div className="mb-6 flex flex-wrap gap-3 border-b border-slate-200 pb-6"><Link href="/log-catch" onClick={close} className="coastal-button">{t('nav.log_catch')}</Link>{user ? <><Link href="/dashboard" onClick={close} className="coastal-button secondary">{t('nav.dashboard')}</Link><Link href="/community/messages" onClick={close} className="coastal-button secondary">{t('nav.messages')}</Link><Link href="/settings" onClick={close} className="coastal-button secondary">{t('nav.settings')}</Link><button onClick={signOut} className="coastal-button secondary">{t('nav.sign_out')}</button></> : <><Link href="/login" onClick={close} className="coastal-button secondary">{t('nav.sign_in')}</Link><Link href="/signup" onClick={close} className="coastal-button secondary">{t('nav.join')}</Link></>}</div>{profile?.is_admin && <div className="mb-6 border-b border-slate-200 pb-4"><p className="mb-1 text-sm font-semibold text-slate-600">Admin</p><div className="grid grid-cols-2 gap-2">{adminLinks.map(l => <Link key={l.href} href={l.href} onClick={close} className="nav-link min-h-11">{l.label}</Link>)}</div></div>}<div className="mb-4"><LocaleSwitcher /></div><div className="grid gap-2 sm:grid-cols-2">{[...primaryLinks, downloadsLink, ...moreLinks].map(({ href, label, icon: Icon }) => <Link href={href} key={href} onClick={close} aria-current={active(href) ? 'page' : undefined} className="nav-link min-h-11"><Icon size={18} />{t(label)}</Link>)}</div></div>}
  </nav>;
}
