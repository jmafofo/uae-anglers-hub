'use client';
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { Fish, WifiOff, Database, Link as LinkIcon, ChevronRight, Smartphone, Star, X, Bell, Check, Download, BadgeCheck, BookOpen, Camera, RefreshCw, MapPin, Image as ImageIcon, House, Map as MapIcon, List } from 'lucide-react';

import { APP_STORE_URL, GOOGLE_PLAY_URL, ANDROID_APK_URL, PREMIUM_MONTH_LABEL, PREMIUM_YEAR_LABEL, PREMIUM_YEAR_PER_MONTH_LABEL } from '@/lib/ocean-sentinel';
import { fishSpecies } from '@/lib/species';
import { getSupabase } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

// ── Realistic phone screen mockups ───────────────────────────────────────────

function PhoneHomeScreen() {
  const { t } = useT();
  return (
    <div className="w-full h-full flex flex-col" style={{ background: '#0a1628', fontFamily: 'system-ui, sans-serif' }}>
      {/* Status bar */}
      <div className="flex justify-between items-center px-3 pt-2 pb-1">
        <span style={{ color: '#8ab4d4', fontSize: 7 }}>9:41</span>
        <div className="flex gap-1 items-center">
          <div style={{ width: 8, height: 5, border: '1px solid #8ab4d4', borderRadius: 1.5, position: 'relative' }}>
            <div style={{ position: 'absolute', top: 1, left: 1, right: 1, bottom: 1, background: '#00d4aa', borderRadius: 1 }} />
          </div>
        </div>
      </div>
      {/* Header */}
      <div className="px-3 pt-1 pb-2" style={{ borderBottom: '1px solid #142954' }}>
        <div style={{ color: '#e8f4fd', fontWeight: 800, fontSize: 11 }}>Ocean Sentinel</div>
        <div style={{ color: '#8ab4d4', fontSize: 7, marginTop: 1 }}>{t('os.mock_tagline')}</div>
      </div>
      {/* Quick action */}
      <div className="px-3 pt-2">
        <div className="rounded-lg flex items-center justify-center gap-1.5" style={{ background: '#00d4aa', padding: '6px 0', marginBottom: 8 }}>
          <Camera size={10} color="#0a1628" />
          <span style={{ color: '#0a1628', fontWeight: 700, fontSize: 8 }}>{t('os.mock_scan')}</span>
        </div>
        <div style={{ color: '#8ab4d4', fontSize: 7, marginBottom: 6, fontWeight: 600 }}>{t('os.mock_recent')}</div>
        {[
          { name: 'Sobaity Seabream', conf: 85, time: t('os.mock_2h'), color: '#00d4aa' },
          { name: 'Yellowfin Tuna', conf: 91, time: t('os.mock_1d'), color: '#00d4aa' },
          { name: t('os.mock_unidentified'), conf: 32, time: t('os.mock_2d'), color: '#ffb74d' },
        ].map((item) => (
          <div key={item.name} className="flex items-center justify-between rounded-lg mb-1.5" style={{ background: '#0f2044', padding: '5px 7px' }}>
            <div>
              <div style={{ color: '#e8f4fd', fontSize: 7.5, fontWeight: 600 }}>{item.name}</div>
              <div style={{ color: '#8ab4d4', fontSize: 6.5 }}>{item.time}</div>
            </div>
            <div style={{ color: item.color, fontSize: 7.5, fontWeight: 700 }}>{item.conf}%</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PhoneCameraScreen() {
  const { t } = useT();
  return (
    <div className="w-full h-full flex flex-col relative" style={{ background: '#000' }}>
      {/* Top bar */}
      <div className="flex justify-between items-center px-3 py-2" style={{ background: 'rgba(0,0,0,0.6)' }}>
        <span style={{ width: 9 }} />
        <span style={{ color: '#fff', fontWeight: 700, fontSize: 8 }}>{t('os.mock_scanner')}</span>
        <RefreshCw size={9} color="#fff" />
      </div>
      {/* Viewfinder area */}
      <div className="flex-1 flex flex-col items-center justify-center relative">
        {/* Simulated water/scene */}
        <div className="absolute inset-0"><img src="/fish-species/commons/sobaity-seabream.jpg" alt="" className="h-full w-full object-cover" /></div>
        {/* Corner brackets */}
        <div className="relative" style={{ width: 70, height: 70, zIndex: 2 }}>
          {[
            { top: 0, left: 0, borderTop: '2px solid #00d4aa', borderLeft: '2px solid #00d4aa', borderRadius: '2px 0 0 0' },
            { top: 0, right: 0, borderTop: '2px solid #00d4aa', borderRight: '2px solid #00d4aa', borderRadius: '0 2px 0 0' },
            { bottom: 0, left: 0, borderBottom: '2px solid #00d4aa', borderLeft: '2px solid #00d4aa', borderRadius: '0 0 0 2px' },
            { bottom: 0, right: 0, borderBottom: '2px solid #00d4aa', borderRight: '2px solid #00d4aa', borderRadius: '0 0 2px 0' },
          ].map((style, i) => (
            <div key={i} style={{ position: 'absolute', width: 14, height: 14, ...style }} />
          ))}
        </div>
        <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 6.5, marginTop: 6, zIndex: 2 }}>{t('os.mock_centre')}</div>
        {/* GPS badge */}
        <div className="flex items-center gap-1 rounded-full px-2 py-0.5 mt-2" style={{ background: 'rgba(0,212,170,0.2)', border: '1px solid #00d4aa', zIndex: 2 }}>
          <MapPin size={6} color="#00d4aa" />
          <span style={{ color: '#00d4aa', fontSize: 6, fontWeight: 700 }}>GPS</span>
        </div>
      </div>
      {/* Bottom controls */}
      <div className="flex items-center justify-around px-4 py-3" style={{ background: 'rgba(0,0,0,0.6)' }}>
        <ImageIcon size={12} color="#fff" />
        <div className="rounded-full flex items-center justify-center" style={{ width: 28, height: 28, border: '3px solid #fff' }}>
          <div className="rounded-full" style={{ width: 20, height: 20, background: '#fff' }} />
        </div>
        <div style={{ width: 24 }} />
      </div>
    </div>
  );
}

function PhoneResultScreen() {
  const { t } = useT();
  return (
    <div className="w-full h-full flex flex-col" style={{ background: '#0a1628' }}>
      <div className="px-3 pt-3 pb-2 flex items-center gap-2" style={{ borderBottom: '1px solid #142954' }}>
        <span className="inline-block rtl:rotate-180" style={{ fontSize: 10, color: '#e8f4fd' }}>←</span>
        <span style={{ color: '#e8f4fd', fontWeight: 700, fontSize: 9 }}>{t('os.mock_result')}</span>
      </div>
      {/* Fish image placeholder */}
      <div className="mx-3 mt-2 rounded-xl overflow-hidden" style={{ background: '#0f2044', height: 44, border: '1px solid #142954' }}>
        <img src="/fish-species/commons/sobaity-seabream.jpg" alt="" className="h-full w-full object-cover" />
      </div>
      {/* Top result */}
      <div className="mx-3 mt-2 rounded-xl p-2" style={{ background: '#0f2044', border: '1px solid #142954' }}>
        <div className="flex justify-between items-start mb-1">
          <div>
            <div style={{ color: '#e8f4fd', fontWeight: 800, fontSize: 9 }}>Sobaity Seabream</div>
            <div style={{ color: '#8ab4d4', fontSize: 7, fontStyle: 'italic' }}>Sparidentex hasta</div>
          </div>
          <div style={{ background: 'rgba(0,212,170,0.15)', border: '1px solid #00d4aa', borderRadius: 6, padding: '2px 5px' }}>
            <span style={{ color: '#00d4aa', fontWeight: 700, fontSize: 8 }}>85%</span>
          </div>
        </div>
        {/* Confidence bar */}
        <div className="rounded-full overflow-hidden" style={{ height: 4, background: '#142954' }}>
          <div className="h-full rounded-full" style={{ width: '85%', background: '#00d4aa' }} />
        </div>
        <div style={{ color: '#8ab4d4', fontSize: 6, marginTop: 3 }}>{t('os.mock_features')}</div>
      </div>
      {/* Alternatives */}
      <div className="px-3 mt-2">
        <div style={{ color: '#8ab4d4', fontSize: 6.5, fontWeight: 600, marginBottom: 4 }}>{t('os.mock_alternatives')}</div>
        {[{ name: 'Emperor Bream', pct: 52 }, { name: 'Silver Grunt', pct: 31 }].map((a) => (
          <div key={a.name} className="flex items-center justify-between rounded-lg mb-1" style={{ background: '#0f2044', padding: '4px 7px' }}>
            <span style={{ color: '#c5dff0', fontSize: 7 }}>{a.name}</span>
            <span style={{ color: '#8ab4d4', fontSize: 7 }}>{a.pct}%</span>
          </div>
        ))}
      </div>
      {/* Save button */}
      <div className="mx-3 mt-auto mb-2 rounded-xl flex items-center justify-center gap-1" style={{ background: '#00d4aa', padding: '7px 0' }}>
        <Check size={8} color="#0a1628" />
        <span style={{ color: '#0a1628', fontWeight: 700, fontSize: 8 }}>{t('os.mock_save')}</span>
      </div>
    </div>
  );
}

function PhoneDetailScreen() {
  const { t } = useT();
  return (
    <div className="w-full h-full flex flex-col" style={{ background: '#0a1628' }}>
      <div className="px-3 pt-3 pb-2 flex items-center gap-2" style={{ borderBottom: '1px solid #142954' }}>
        <span className="inline-block rtl:rotate-180" style={{ fontSize: 10, color: '#e8f4fd' }}>←</span>
        <span style={{ color: '#e8f4fd', fontWeight: 700, fontSize: 9 }}>{t('os.mock_detail')}</span>
      </div>
      <div className="px-3 pt-2">
        <div style={{ color: '#e8f4fd', fontWeight: 800, fontSize: 11 }}>Sobaity Seabream</div>
        <div style={{ color: '#8ab4d4', fontSize: 7.5, fontStyle: 'italic', marginBottom: 6 }}>Sparidentex hasta</div>
        {/* Chips */}
        <div className="flex flex-wrap gap-1 mb-3">
          {[
            { label: t('os.mock_reef'), color: '#00d4aa' },
            { label: t('os.mock_arabian_gulf'), color: '#4fc3f7' },
            { label: t('os.mock_edible'), color: '#81c784' },
            { label: 'LC', color: '#aaa' },
          ].map((chip) => (
            <span key={chip.label} style={{ background: '#0f2044', color: chip.color, fontSize: 6.5, fontWeight: 600, borderRadius: 5, padding: '2px 6px', border: `1px solid ${chip.color}30` }}>
              {chip.label}
            </span>
          ))}
        </div>
        {/* Info rows */}
        {[
          { k: t('os.mock_max_size'), v: '75 cm' },
          { k: t('os.mock_max_weight'), v: '12 kg' },
          { k: t('os.mock_depth'), v: '10–80 m' },
          { k: t('os.mock_diet'), v: t('os.mock_diet_value') },
        ].map(({ k, v }) => (
          <div key={k} className="flex justify-between mb-1" style={{ borderBottom: '1px solid #0f2044', paddingBottom: 3 }}>
            <span style={{ color: '#8ab4d4', fontSize: 6.5 }}>{k}</span>
            <span style={{ color: '#e8f4fd', fontSize: 6.5, fontWeight: 600 }}>{v}</span>
          </div>
        ))}
        <div style={{ color: '#c5dff0', fontSize: 6.5, lineHeight: 1.5, marginTop: 5 }}>
          {t('os.mock_desc')}
        </div>
      </div>
    </div>
  );
}

function PhoneCatchesScreen() {
  const { t } = useT();
  return (
    <div className="w-full h-full flex flex-col" style={{ background: '#0a1628' }}>
      <div className="px-3 pt-3 pb-2" style={{ borderBottom: '1px solid #142954' }}>
        <div style={{ color: '#e8f4fd', fontWeight: 800, fontSize: 11 }}>{t('os.mock_my_catches')}</div>
        <div style={{ color: '#8ab4d4', fontSize: 7 }}>{t('os.mock_this_week')}</div>
      </div>
      <div className="px-3 pt-2 flex-1">
        {[
          { name: 'Sobaity Seabream', sci: 'Sparidentex hasta', time: t('os.mock_today'), loc: 'Dubai Marina', conf: 85 },
          { name: 'Yellowfin Tuna', sci: 'Thunnus albacares', time: t('os.mock_yesterday'), loc: t('os.mock_fujairah_offshore'), conf: 91 },
          { name: t('os.mock_unidentified'), sci: 'unnamed_0007', time: t('os.mock_2_days'), loc: 'Abu Dhabi', conf: 32 },
        ].map((c, i) => (
          <div key={i} className="rounded-xl mb-2 p-2" style={{ background: '#0f2044', border: '1px solid #142954' }}>
            <div className="flex justify-between items-start">
              <div>
                <div style={{ color: '#e8f4fd', fontSize: 8, fontWeight: 700 }}>{c.name}</div>
                <div style={{ color: '#8ab4d4', fontSize: 6, fontStyle: 'italic' }}>{c.sci}</div>
              </div>
              <div style={{ color: c.conf > 60 ? '#00d4aa' : '#ffb74d', fontSize: 7.5, fontWeight: 700 }}>{c.conf}%</div>
            </div>
            <div className="flex gap-2 mt-1">
              <span style={{ color: '#8ab4d4', fontSize: 6 }}>{c.time}</span>
              <span style={{ color: '#8ab4d4', fontSize: 6 }}>{c.loc}</span>
            </div>
          </div>
        ))}
      </div>
      {/* Tab bar */}
      <div className="flex justify-around items-center py-2" style={{ borderTop: '1px solid #142954' }}>
        {[House, Camera, MapIcon, List].map((Icon, i) => (
          <div key={i} className="flex flex-col items-center gap-0.5">
            <Icon size={10} color="#e8f4fd" style={{ opacity: i === 3 ? 1 : 0.4 }} />
            <div style={{ width: 3, height: 3, borderRadius: '50%', background: i === 3 ? '#00d4aa' : 'transparent' }} />
          </div>
        ))}
      </div>
    </div>
  );
}

// Phrase keys; translated at render.
const APP_SCREENS = [
  { label: 'os.screen_home', desc: 'os.screen_home_desc', Screen: PhoneHomeScreen },
  { label: 'os.screen_camera', desc: 'os.screen_camera_desc', Screen: PhoneCameraScreen },
  { label: 'os.screen_result', desc: 'os.screen_result_desc', Screen: PhoneResultScreen },
  { label: 'os.mock_detail', desc: 'os.screen_detail_desc', Screen: PhoneDetailScreen },
  { label: 'os.mock_my_catches', desc: 'os.screen_catches_desc', Screen: PhoneCatchesScreen },
];

function StoreButton({ href, small, big }: { href: string; small: string; big: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-white border border-slate-300 hover:border-teal-700 rounded-xl px-5 py-3 transition-all">
      <Smartphone className="h-6 w-6 text-teal-800" strokeWidth={1.5} />
      <div className="text-start">
        <p className="text-xs text-slate-600">{small}</p>
        <p className="text-[#15313f] font-bold text-sm">{big}</p>
      </div>
    </a>
  );
}

export default function OceanSentinelPage() {
  const { t, dir } = useT();
  const speciesCount = fishSpecies.length;
  const [justSubscribed, setJustSubscribed] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('subscribed=1')) {
      setJustSubscribed(true);
    }
  }, []);

  async function handleSubscribe(plan: 'month' | 'year' = 'month') {
    // Redirect to login first if not authenticated; the checkout handles the rest
    const { data: { session } } = await getSupabase().auth.getSession();
    const token = session?.access_token;
    if (!token) {
      window.location.href = '/login?next=/ocean-sentinel%23pricing';
      return;
    }
    const res = await fetch('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'ocean_sentinel', plan }),
    });
    const { url, error } = await res.json();
    if (url) window.location.href = url;
    else alert(error ?? t('os.checkout_error'));
  }

  return (
    <div dir={dir} className="min-h-screen">
      {/* Hero */}
      <section
        className="relative pt-28 pb-20 px-4 overflow-hidden"
        style={{
          background:
            '#f1f6f5',
        }}
      >
        {/* Background pattern */}

        <div className="relative z-10 max-w-4xl mx-auto text-center">
          {justSubscribed && (
            <div className="inline-flex items-center gap-2 bg-teal-500/20 border border-teal-500/50 rounded-full px-4 py-1.5 text-teal-800 text-sm mb-4">
              <Check className="w-4 h-4" /> {t('os.premium_on')}
            </div>
          )}
          <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/30 rounded-full px-4 py-1.5 text-teal-800 text-sm mb-6">
            <Smartphone className="w-4 h-4" />
            {APP_STORE_URL ? t('os.available_both') : t('os.available_android')}
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif tracking-tight text-[#15313f] mb-4">
            Ocean Sentinel
          </h1>
          <p className="text-2xl font-semibold text-teal-800 mb-5">{t('os.subtitle')}</p>
          <p className="text-slate-600 text-lg max-w-2xl mx-auto mb-8">
            {t('os.hero_body')}
          </p>

          {/* Download buttons */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-4">
            {APP_STORE_URL && <StoreButton href={APP_STORE_URL} small={t('os.download_on')} big="App Store" />}
            <StoreButton href={GOOGLE_PLAY_URL || ANDROID_APK_URL} small={GOOGLE_PLAY_URL ? t('os.get_it_on') : t('os.download_for')} big={GOOGLE_PLAY_URL ? 'Google Play' : 'Android'} />
          </div>
          {!APP_STORE_URL && <p className="text-slate-600 text-sm mb-3">{t('os.android_not_iphone')}</p>}
          <a href="#pricing" className="text-teal-800 hover:text-teal-800 transition-colors text-sm underline underline-offset-2">
            {t('os.view_pricing', { price: PREMIUM_MONTH_LABEL.replace(' ', '\u00a0') })} <span aria-hidden className="inline-block rtl:rotate-180">→</span>
          </a>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 pb-16 space-y-20">
        {/* Feature Highlights */}
        <section>
          <h2 className="text-2xl font-bold text-[#15313f] mb-8 text-center">{t('os.why')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {[
              {
                icon: Star,
                title: t('os.f_ai_title'),
                desc: t('os.f_ai_desc', { n: speciesCount }),
                color: 'text-teal-800 bg-teal-500/10',
                badge: null,
              },
              {
                icon: WifiOff,
                title: t('os.f_gps_title'),
                desc: t('os.f_gps_desc'),
                color: 'text-teal-800 bg-teal-500/10',
                badge: t('os.badge_key'),
              },
              {
                icon: Database,
                title: t('os.f_db_title'),
                desc: t('os.f_db_desc', { n: speciesCount }),
                color: 'text-teal-800 bg-teal-500/10',
                badge: null,
              },
              {
                icon: LinkIcon,
                title: t('os.f_sync_title'),
                desc: t('os.f_sync_desc'),
                color: 'text-teal-800 bg-teal-500/10',
                badge: null,
              },
              {
                icon: Bell,
                title: t('os.f_push_title'),
                desc: t('os.f_push_desc'),
                color: 'text-amber-800 bg-amber-500/10',
                badge: t('os.badge_new'),
              },
              {
                icon: Database,
                title: t('os.f_feed_title'),
                desc: t('os.f_feed_desc'),
                color: 'text-teal-800 bg-teal-500/10',
                badge: t('os.badge_new'),
              },
              {
                icon: WifiOff,
                title: t('os.f_nav_title'),
                desc: t('os.f_nav_desc'),
                color: 'text-teal-800 bg-teal-500/10',
                badge: t('os.badge_new'),
              },
            ].map(({ icon: Icon, title, desc, color, badge }) => (
              <div key={title} className="p-6 rounded-2xl bg-white border border-slate-200 relative">
                {badge && (
                  <span className={`absolute top-4 end-4 text-xs px-2 py-0.5 rounded-full ${
                    badge === 'Coming Soon' ? 'bg-yellow-500/20 text-yellow-800 border border-yellow-500/30' : 'bg-teal-500/20 text-teal-800 border border-teal-500/30'
                  }`}>
                    {badge}
                  </span>
                )}
                <div className={`w-10 h-10 rounded-full ${color} flex items-center justify-center mb-4`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-[#15313f] mb-2">{title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* App Screenshots */}
        <section>
          <h2 className="text-2xl font-bold text-[#15313f] mb-3 text-center">{t('os.preview')}</h2>
          <p className="text-slate-600 text-center mb-10 text-sm">{t('os.preview_sub')}</p>
          <div className="flex flex-wrap justify-center gap-5">
            {APP_SCREENS.map(({ label, desc, Screen }) => (
              <div key={label} className="flex flex-col items-center gap-3">
                {/* Phone frame */}
                <div
                  className="relative overflow-hidden shadow-2xl"
                  style={{
                    width: 144,
                    aspectRatio: '9/19',
                    borderRadius: 24,
                    border: '2px solid rgba(255,255,255,0.12)',
                    boxShadow: '0 0 0 1px rgba(0,212,170,0.15), 0 25px 50px rgba(0,0,0,0.6)',
                  }}
                >
                  {/* Notch */}
                  <div style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', zIndex: 10, width: 32, height: 6, background: 'rgba(0,0,0,0.8)', borderRadius: '0 0 8px 8px' }} />
                  <Screen />
                </div>
                <p className="text-[#15313f] text-xs font-semibold text-center" style={{ maxWidth: 144 }}>{t(label)}</p>
                <p className="text-slate-600 text-xs text-center" style={{ maxWidth: 144 }}>{t(desc)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Tech specs */}
        <section className="p-8 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-50 border border-teal-500/20">
          <h2 className="text-2xl font-bold text-[#15313f] mb-6">{t('os.tech')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
            {[
              { label: t('os.t_model'), value: 'Claude Vision (Sonnet)' },
              { label: t('os.t_location'), value: t('os.t_location_v') },
              { label: t('os.t_species'), value: t('os.t_species_v', { n: speciesCount }) },
              { label: t('os.t_candidates'), value: t('os.t_candidates_v') },
              { label: t('os.t_platforms'), value: APP_STORE_URL ? 'iOS 15+ / Android 10+' : 'Android 10+' },
              { label: t('os.t_sync'), value: t('os.t_sync_v') },
              { label: t('os.t_social'), value: t('os.t_social_v') },
              { label: t('os.t_nav'), value: t('os.t_nav_v') },
              { label: t('os.t_notif'), value: t('os.t_notif_v') },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-slate-600 text-xs mb-1">{label}</p>
                <p className="text-[#15313f] font-semibold">{value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing">
          <h2 className="text-2xl font-bold text-[#15313f] mb-3 text-center">{t('os.pricing')}</h2>
          <p className="text-slate-600 text-center text-sm mb-10">{t('os.pricing_sub')}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Free */}
            <div className="p-7 rounded-2xl bg-white border border-slate-200 flex flex-col">
              <p className="text-slate-600 text-sm font-semibold mb-1">{t('os.free')}</p>
              <p className="text-4xl font-extrabold text-[#15313f] mb-1">AED 0</p>
              <p className="text-slate-600 text-xs mb-4">{t('os.free_download')}</p>
              <p className="text-[#15313f] text-sm font-semibold mb-5">{t('os.free_tag')}</p>
              <ul className="space-y-4 text-sm text-slate-700 flex-1 mb-8">
                {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-teal-800 mt-0.5 shrink-0" />
                    <span>
                      <span className="block font-semibold text-[#15313f]">{t(`os.fr_${i}_t`)}</span>
                      {t(`os.fr_${i}_d`) && <span className="block text-slate-600 mt-0.5">{t(`os.fr_${i}_d`)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href="/downloads"
                className="block text-center bg-slate-100 hover:bg-slate-100 border border-slate-200 text-[#15313f] font-semibold rounded-xl py-3 text-sm transition-all"
              >
                {t('os.download_free')}
              </Link>
            </div>
            {/* Premium */}
            <div className="p-7 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-50 border border-teal-500/40 flex flex-col relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#23675e] text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
                {t('os.best_value')}
              </div>
              <p className="text-teal-800 text-sm font-semibold mb-1">Premium</p>
              <p className="text-4xl font-extrabold text-[#15313f] mb-1">{PREMIUM_MONTH_LABEL}</p>
              <p className="text-slate-600 text-xs mb-4">{t('os.premium_terms', { month: PREMIUM_MONTH_LABEL, year: PREMIUM_YEAR_LABEL })}</p>
              <p className="text-[#15313f] text-sm font-semibold mb-5">{t('os.prem_tag')}</p>
              <ul className="space-y-4 text-sm text-slate-700 flex-1 mb-8">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-teal-800 mt-0.5 shrink-0" />
                    <span>
                      <span className="block font-semibold text-[#15313f]">{t(`os.pr_${i}_t`)}</span>
                      {t(`os.pr_${i}_d`) && <span className="block text-slate-600 mt-0.5">{t(`os.pr_${i}_d`)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="grid gap-2">
                <button
                  onClick={() => handleSubscribe('year')}
                  className="flex flex-col items-center justify-center bg-[#23675e] hover:bg-[#174e47] text-white font-semibold rounded-xl py-3 text-sm transition-all"
                >
                  <span className="flex items-center gap-2"><BadgeCheck className="w-4 h-4" />{t('os.go_yearly', { price: PREMIUM_YEAR_LABEL })}</span>
                  <span className="text-xs font-normal text-teal-50">{t('os.yearly_note', { price: PREMIUM_YEAR_PER_MONTH_LABEL })}</span>
                </button>
                <button
                  onClick={() => handleSubscribe('month')}
                  className="flex items-center justify-center gap-2 border border-[#23675e] bg-white hover:bg-teal-50 text-[#23675e] font-semibold rounded-xl py-3 text-sm transition-all"
                >
                  {t('os.monthly', { price: PREMIUM_MONTH_LABEL })}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Links to related pages */}
        <section>
          <h2 className="text-2xl font-bold text-[#15313f] mb-6 text-center">{t('os.explore')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              href="/species"
              className="group flex items-center justify-between p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-500/40 transition-all"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-teal-800" />
                </div>
                <div>
                  <p className="text-[#15313f] font-semibold">{t('os.species_guide')}</p>
                  <p className="text-slate-600 text-sm">{t('os.species_guide_desc', { n: speciesCount })}</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-teal-800 transition-colors rtl:rotate-180" />
            </Link>
            <Link
              href="/research"
              className="group flex items-center justify-between p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-500/40 transition-all"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
                  <Database className="w-5 h-5 text-teal-800" />
                </div>
                <div>
                  <p className="text-[#15313f] font-semibold">{t('os.research')}</p>
                  <p className="text-slate-600 text-sm">{t('os.research_desc')}</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-teal-800 transition-colors rtl:rotate-180" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
