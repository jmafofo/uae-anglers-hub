'use client';
import { useT } from '@/components/I18nProvider';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Users, UserPlus, Shield, UserX, Loader2, Award } from 'lucide-react';

interface Member {
  id: string; display_name: string; username: string; avatar_url: string | null;
  role: string; joined_at: string;
}

export default function ClubSettingsPage() {
  const { t, dir } = useT();
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [inviteUsername, setInviteUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [error, setError] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  useEffect(() => {
    load();
  }, [slug]);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/clubs/${slug}/members`);
      const data = await res.json();
      if (res.ok) {
        setMembers(data.members ?? []);
      } else {
        setError(data.error || t('club.load_members_failed'));
      }
    } catch {
      setError(t('club.network'));
    }
    setLoading(false);
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError('');
    setInviteSuccess('');
    setInviteLoading(true);

    try {
      const res = await fetch(`/api/clubs/${slug}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: inviteUsername.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setInviteSuccess(t('club.invited', { name: inviteUsername.trim() }));
        setInviteUsername('');
      } else {
        setInviteError(data.error || t('club.invite_failed'));
      }
    } catch {
      setInviteError(t('club.network'));
    }
    setInviteLoading(false);
  }

  async function handleRemove(userId: string) {
    if (!confirm(t('club.confirm_remove'))) return;
    try {
      const res = await fetch(`/api/clubs/${slug}/members/${userId}`, { method: 'DELETE' });
      if (res.ok) {
        setMembers((prev) => prev.filter((m) => m.id !== userId));
      }
    } catch {
      // ignore
    }
  }

  async function handleChangeRole(userId: string, newRole: string) {
    try {
      const res = await fetch(`/api/clubs/${slug}/members/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        setMembers((prev) => prev.map((m) => (m.id === userId ? { ...m, role: newRole } : m)));
      }
    } catch {
      // ignore
    }
  }

  if (loading) return <div className="min-h-screen pt-20 flex items-center justify-center text-slate-600">{t('community.loading')}</div>;
  if (error) return <div className="min-h-screen pt-20 flex items-center justify-center text-red-700">{error}</div>;

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-2xl mx-auto">
        <Link href={`/clubs/${slug}`} className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('club.back')}
        </Link>

        <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-6">{t('club.settings_title')}</h1>

        {/* Invite Members */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 mb-6">
          <h2 className="text-lg font-bold text-[#15313f] mb-4 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-teal-800" />
            {t('club.invite_members')}
          </h2>
          <form onSubmit={handleInvite} className="flex gap-2">
            <input
              type="text"
              value={inviteUsername}
              onChange={(e) => setInviteUsername(e.target.value)}
              placeholder={t('club.enter_username')}
              className="flex-1 px-4 py-2 rounded-lg bg-white border border-slate-200 text-[#15313f] placeholder-slate-500 focus:outline-none focus:border-teal-500/50 transition-colors text-sm"
            />
            <button
              type="submit"
              disabled={inviteLoading || !inviteUsername.trim()}
              className="px-4 py-2 rounded-lg bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {inviteLoading ? '...' : t('club.invite')}
            </button>
          </form>
          {inviteError && <p className="text-red-700 text-sm mt-2">{inviteError}</p>}
          {inviteSuccess && <p className="text-teal-800 text-sm mt-2">{inviteSuccess}</p>}
        </div>

        {/* Member List */}
        <div className="p-5 rounded-xl bg-white border border-slate-200">
          <h2 className="text-lg font-bold text-[#15313f] mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-800" />
            {t('club.members_count', { n: members.length })}
          </h2>

          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-white border border-slate-200">
                <div className="flex items-center gap-3">
                  {m.avatar_url ? (
                    <img src={m.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-teal-500/20 flex items-center justify-center text-xs text-teal-800 font-bold">
                      {(m.display_name || m.username)?.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <Link href={`/profile/${m.username}`} className="text-sm font-medium text-[#15313f] hover:text-teal-800 transition-colors">
                      {m.display_name || m.username}
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-600">@{m.username}</span>
                      {m.role === 'owner' && <Award className="w-3 h-3 text-yellow-800" />}
                      {m.role === 'admin' && <Shield className="w-3 h-3 text-teal-800" />}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={m.role}
                    onChange={(e) => handleChangeRole(m.id, e.target.value)}
                    className="px-2 py-1 rounded bg-white border border-slate-200 text-xs text-slate-700 focus:outline-none"
                  >
                    <option value="member">{t('club.opt_member')}</option>
                    <option value="admin">{t('club.opt_admin')}</option>
                    <option value="owner">{t('club.opt_owner')}</option>
                  </select>
                  <button
                    onClick={() => handleRemove(m.id)}
                    className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-700 hover:bg-red-500/20 transition-colors"
                    title={t('club.remove_member')}
                  >
                    <UserX className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
