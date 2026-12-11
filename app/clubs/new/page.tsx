'use client';
import { useT } from '@/components/I18nProvider';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Anchor, Plus } from 'lucide-react';

export default function CreateClubPage() {
  const { t, dir } = useT();
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/clubs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim() || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('club.create_failed'));
        setLoading(false);
        return;
      }

      router.push(`/clubs/${data.club.slug}`);
    } catch {
      setError(t('club.network_error'));
      setLoading(false);
    }
  }

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-xl mx-auto">
        <Link href="/clubs" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#15313f] text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('club.clubs')}
        </Link>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center">
            <Anchor className="w-5 h-5 text-teal-800" />
          </div>
          <div>
            <h1 className="text-2xl font-serif tracking-tight text-[#15313f]">{t('club.create_a')}</h1>
            <p className="text-slate-600 text-sm">{t('club.create_sub')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('club.f_name')}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('club.f_name_ph')}
              maxLength={80}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-[#15313f] placeholder-slate-500 focus:outline-none focus:border-teal-500/50 transition-colors"
            />
            <p className="text-xs text-slate-600 mt-1">{name.length}/80</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('club.f_desc')}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('club.f_desc_ph')}
              rows={4}
              maxLength={500}
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-[#15313f] placeholder-slate-500 focus:outline-none focus:border-teal-500/50 transition-colors resize-none"
            />
            <p className="text-xs text-slate-600 mt-1">{description.length}/500</p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-700 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || name.trim().length < 2}
            className="w-full py-3 rounded-xl bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 text-white font-bold transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              t('club.creating')
            ) : (
              <>
                <Plus className="w-4 h-4" />
                {t('club.create')}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
