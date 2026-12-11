'use client';
import { intlLocale } from '@/lib/i18n/config';
import { useT } from '@/components/I18nProvider';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Plus, LogOut, User, Settings, Copy, Check, Share2, Users, Camera } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import type { User as SupabaseUser } from '@supabase/supabase-js';

interface Profile {
  username: string;
  display_name: string;
  bio: string | null;
  emirate: string | null;
  total_catches: number;
  referral_count: number;
  created_at: string;
}

interface Catch {
  id: string;
  species: string;
  weight_kg: number | null;
  location_name: string | null;
  caught_at: string;
  photo_url: string | null;
  photo_urls: string[] | null;
  is_public: boolean;
}

export default function DashboardPage() {
  const { t, dir, locale } = useT();
  const router = useRouter();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [catches, setCatches] = useState<Catch[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const inviteLink = typeof window !== 'undefined' && profile
    ? `${window.location.origin}/signup?ref=${encodeURIComponent(profile.username)}`
    : '';

  useEffect(() => {
    async function load() {
      const sb = getSupabase();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) { router.push('/login'); return; }
      setUser(user);

      const { data: prof } = await sb
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      setProfile(prof);

      const { data: myCatches } = await sb
        .from('catches')
        .select('*')
        .eq('user_id', user.id)
        .order('caught_at', { ascending: false })
        .limit(20);
      setCatches(myCatches ?? []);
      setLoading(false);
    }
    load();
  }, [router]);

  async function handleSignOut() {
    await getSupabase().auth.signOut();
    router.push('/');
  }

  if (loading) {
    return (
      <div dir={dir} className="min-h-screen pt-20 flex items-center justify-center text-slate-600">
        {t('dash.loading')}
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-4xl mx-auto">
        {/* Profile bar */}
        <div className="flex items-center justify-between mb-8 p-5 rounded-2xl bg-white border border-slate-200">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-teal-700 flex items-center justify-center text-white font-bold text-lg">
              {profile?.display_name?.[0]?.toUpperCase() ?? '?'}
            </div>
            <div>
              <p className="font-bold text-[#15313f]">{profile?.display_name}</p>
              <p className="text-slate-600 text-sm">@{profile?.username}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/profile/${profile?.username}`}
              className="flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm transition-colors"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">{t('dash.public_profile')}</span>
            </Link>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-1.5 text-slate-600 hover:text-red-700 text-sm transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t('dash.sign_out')}</span>
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            { label: t('dash.total_catches'), value: profile?.total_catches ?? 0, icon: Camera },
            { label: t('logcatch.emirate'), value: profile?.emirate ?? '—', icon: MapPin },
            {
              label: t('dash.member_since'),
              value: profile ? new Date(profile.created_at).getFullYear() : '—',
              icon: Settings,
            },
            { label: t('dash.invites'), value: profile?.referral_count ?? 0, icon: Users },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="p-4 rounded-xl bg-white border border-slate-200 text-center">
              <Icon className="w-5 h-5 text-teal-800 mx-auto mb-2" />
              <div className="text-2xl font-bold text-[#15313f]">{value}</div>
              <div className="text-slate-600 text-xs mt-1">{label}</div>
            </div>
          ))}
        </div>

        {/* Invite link */}
        <div className="rounded-2xl bg-teal-500/5 border border-teal-500/15 p-5 mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Share2 className="w-4 h-4 text-teal-800" />
            <p className="text-teal-800 text-xs font-semibold uppercase tracking-wider">{t('dash.invite_friends')}</p>
          </div>
          <p className="text-sm text-slate-600 mb-3">
            {t('dash.invite_text')}
          </p>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 truncate">
              {inviteLink || t('community.loading')}
            </div>
            <button
              onClick={() => {
                if (!inviteLink) return;
                navigator.clipboard.writeText(inviteLink);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="shrink-0 flex items-center gap-1.5 bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? t('share.copied') : t('dash.copy')}
            </button>
          </div>
        </div>

        {/* Log catch CTA */}
        <Link
          href="/log-catch"
          className="flex items-center justify-center gap-2 w-full py-4 rounded-xl bg-[#23675e] hover:bg-[#174e47] text-white font-bold text-base transition-colors mb-8"
        >
          <Plus className="w-5 h-5" />
          {t('dash.log_new')}
        </Link>

        {/* Catch history */}
        <h2 className="text-xl font-bold text-[#15313f] mb-5">{t('dash.history')}</h2>

        {catches.length === 0 ? (
          <div className="text-center py-16 text-slate-600">
            <Camera className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>{t('dash.no_catches')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {catches.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-4 p-4 rounded-xl bg-white border border-slate-200"
              >
                {(c.photo_urls?.[0] ?? c.photo_url) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={(c.photo_urls?.[0] ?? c.photo_url)!}
                    alt={c.species}
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <Camera className="w-6 h-6 text-slate-600" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[#15313f]">{c.species}</p>
                  <div className="flex items-center gap-3 text-xs text-slate-600 mt-0.5">
                    {c.weight_kg && <span>{c.weight_kg} kg</span>}
                    {c.location_name && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {c.location_name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <p className="text-xs text-slate-600">
                    {new Date(c.caught_at).toLocaleDateString(locale === 'en' ? 'en-AE' : intlLocale(locale), {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </p>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full mt-1 inline-block ${
                      c.is_public
                        ? 'bg-teal-500/10 text-teal-800 border border-teal-500/20'
                        : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {c.is_public ? t('forum.vis_public') : t('forum.vis_private')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
