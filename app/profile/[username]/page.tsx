import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Calendar, Award } from 'lucide-react';
import OnlineDot from '@/components/OnlineDot';
import FollowButton from '@/components/FollowButton';
import ProfileTabs from '@/components/posts/ProfileTabs';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getCrownCount } from '@/lib/crowns';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, bio, emirate')
    .eq('username', username)
    .single();

  if (!profile) return { title: 'Angler not found' };

  return {
    title: `${profile.display_name} (@${username})`,
    description:
      profile.bio ||
      `${profile.display_name} is a UAE angler${profile.emirate ? ` based in ${profile.emirate}` : ''}. View their catch log on UAEAngler.`,
  };
}

export default async function ProfilePage({ params }: PageProps) {
  const { username } = await params;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username)
    .single();

  if (!profile) notFound();

  // Posts
  const admin = getSupabaseAdmin();
  const { data: posts } = await admin
    .from('posts')
    .select('id, caption, created_at, likes_count:post_likes(count), comments_count:post_comments(count), media:post_media(media_url, media_type)')
    .eq('user_id', profile.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  // Activity wall
  const { data: wallItems } = await supabase
    .from('profile_wall')
    .select('*')
    .eq('user_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(20);

  const joinedYear = new Date(profile.created_at).getFullYear();

  // Follower / following counts
  const { count: followerCount } = await admin
    .from('follows')
    .select('*', { count: 'exact', head: true })
    .eq('following_id', profile.id);
  const { count: followingCount } = await admin
    .from('follows')
    .select('*', { count: 'exact', head: true })
    .eq('follower_id', profile.id);

  // Hall of Fame crowns (weekly wins, best-effort over the past year)
  const crownCount = await getCrownCount(profile.id);
  const { t, dir } = await getT();

  // Social links
  const socials = [
    { key: 'instagram_handle' as const, label: 'Instagram', url: (v: string) => `https://instagram.com/${v}` },
    { key: 'tiktok_handle' as const, label: 'TikTok', url: (v: string) => `https://tiktok.com/@${v}` },
    { key: 'youtube_channel' as const, label: 'YouTube', url: (v: string) => v.startsWith('http') ? v : `https://youtube.com/@${v}` },
    { key: 'facebook_page' as const, label: 'Facebook', url: (v: string) => v.startsWith('http') ? v : `https://facebook.com/${v}` },
  ];

  const postItems = (posts ?? []).map((p: any) => ({
    id: p.id,
    caption: p.caption,
    created_at: p.created_at,
    likes_count: p.likes_count?.[0]?.count ?? 0,
    comments_count: p.comments_count?.[0]?.count ?? 0,
    has_liked: false,
    media: p.media ?? [],
    profile: {
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
    },
  }));

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-3xl mx-auto">
        {/* ── Instagram-style header ───────────────────────── */}
        <div className="flex items-start gap-5 mb-8">
          {/* Avatar */}
          <div className="shrink-0">
            <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full bg-teal-700 flex items-center justify-center text-white text-3xl sm:text-4xl font-bold overflow-hidden ring-2 ring-teal-500/30">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                profile.display_name?.[0]?.toUpperCase() ?? '?'
              )}
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-3">
              <h1 className="text-lg sm:text-2xl font-serif tracking-tight text-[#15313f] truncate">{profile.display_name}</h1>
              <OnlineDot userId={profile.id} />
            </div>
            <p className="text-slate-600 text-sm mb-4">@{profile.username}</p>

            {/* Stats row */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mb-4">
              <div className="text-center">
                <span className="block text-base sm:text-lg font-bold text-[#15313f]">{postItems.length}</span>
                <span className="text-xs text-slate-600">{t('profile.stat_posts')}</span>
              </div>
              <div className="text-center">
                <span className="block text-base sm:text-lg font-bold text-[#15313f]">{followerCount ?? 0}</span>
                <span className="text-xs text-slate-600">{t('profile.stat_followers')}</span>
              </div>
              <div className="text-center">
                <span className="block text-base sm:text-lg font-bold text-[#15313f]">{followingCount ?? 0}</span>
                <span className="text-xs text-slate-600">{t('profile.stat_following')}</span>
              </div>
              <div className="text-center">
                <span className="block text-base sm:text-lg font-bold text-teal-800">{profile.total_catches ?? 0}</span>
                <span className="text-xs text-slate-600">{t('profile.stat_catches')}</span>
              </div>
              {crownCount > 0 && (
                <Link href="/hall-of-fame" className="text-center group" title={t('profile.crowns_title')}>
                  <span className="flex items-center justify-center gap-1 text-base sm:text-lg font-bold text-amber-800 group-hover:text-amber-800">
                    <Award className="w-4 h-4" fill="currentColor" fillOpacity={0.3} />
                    {crownCount}
                  </span>
                  <span className="text-xs text-amber-800">{t(crownCount === 1 ? 'profile.crown' : 'profile.crowns')}</span>
                </Link>
              )}
            </div>

            {/* Bio + Meta */}
            {profile.bio && (
              <p className="text-sm text-slate-700 mb-2 leading-relaxed">{profile.bio}</p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 mb-3">
              {profile.emirate && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {profile.emirate}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" /> {t('profile.member_since', { year: joinedYear })}
              </span>
            </div>

            {/* Social links */}
            {socials.some((s) => !!profile[s.key]) && (
              <div className="flex flex-wrap gap-2 mb-4">
                {socials
                  .filter((s) => !!profile[s.key])
                  .map((s) => (
                    <a
                      key={s.key}
                      href={s.url(profile[s.key])}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-teal-800 hover:text-teal-800 transition-colors bg-teal-500/10 px-2.5 py-1 rounded-full"
                    >
                      {s.label}
                    </a>
                  ))}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-3">
              <FollowButton userId={profile.id} username={profile.username} />
              {profile.dm_policy !== 'closed' && (
                <Link
                  href={`/community/messages?to=${profile.username}`}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-white border border-slate-200 text-[#15313f] text-sm font-semibold hover:bg-slate-100 transition-colors"
                >
                  {t('profile.message')}
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* ── Tabs ─────────────────────────────────────────── */}
        <ProfileTabs
          profile={profile}
          posts={postItems}
          wallItems={(wallItems ?? []) as any[]}
        />

        <div className="mt-10 text-center">
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-6 py-3 rounded-lg font-semibold text-sm transition-colors"
          >
            {t('profile.join_cta')}
          </Link>
        </div>
      </div>
    </div>
  );
}
