import type { Metadata } from 'next';
import Link from 'next/link';
import { Trophy, Plus, Calendar, MapPin, Users } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

export async function generateMetadata(): Promise<Metadata> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('id')
    .limit(1);
  const isEmpty = !tournaments || tournaments.length === 0;

  return {
    title: 'UAE Fishing Tournaments — Join & Compete',
    description: 'Browse and join fishing tournaments across the UAE. Live leaderboards, multiple scoring types, and prizes for UAE anglers.',
    alternates: {
      canonical: 'https://uaeangler.com/tournaments',
    },
    ...(isEmpty && { robots: { index: false, follow: true } }),
  };
}

export const revalidate = 60;

function statusBadge(status: string) {
  if (status === 'active') return 'bg-green-500/10 text-green-800 border-green-500/20';
  if (status === 'upcoming') return 'bg-teal-500/10 text-teal-800 border-teal-500/20';
  return 'bg-white text-slate-600 border-slate-200';
}

export default async function TournamentsPage() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('*, profiles(display_name)')
    .order('start_date', { ascending: true });

  return (
    <div className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-serif tracking-tight text-[#15313f] mb-1">Tournaments</h1>
            <p className="text-slate-600">Compete with UAE anglers — live leaderboards</p>
          </div>
          <Link
            href="/tournaments/create"
            className="flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create
          </Link>
        </div>

        {(!tournaments || tournaments.length === 0) ? (
          <div className="text-center py-24 text-slate-600">
            <Trophy className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="text-lg mb-2">No tournaments yet.</p>
            <Link href="/tournaments/create" className="text-teal-800 hover:underline text-sm">
              Create the first one
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {tournaments.map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="group p-5 rounded-xl bg-white border border-slate-200 hover:border-teal-500/40 transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <h2 className="font-semibold text-[#15313f] group-hover:text-teal-800 transition-colors leading-snug flex-1 pr-2">
                    {t.title}
                  </h2>
                  <span className={`text-xs border px-2 py-0.5 rounded-full shrink-0 capitalize ${statusBadge(t.status)}`}>
                    {t.status}
                  </span>
                </div>

                {t.description && (
                  <p className="text-slate-600 text-sm line-clamp-2 mb-4">{t.description}</p>
                )}

                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(t.start_date).toLocaleDateString('en-AE', { day: 'numeric', month: 'short' })}
                    {' — '}
                    {new Date(t.end_date).toLocaleDateString('en-AE', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                  {t.emirate && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" /> {t.emirate}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    {t.participant_count} joined
                    {t.max_participants ? ` / ${t.max_participants} max` : ''}
                  </div>
                </div>

                {t.prize_description && (
                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center gap-2">
                    <Trophy className="w-3.5 h-3.5 text-yellow-800" />
                    <span className="text-xs text-yellow-800">{t.prize_description}</span>
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
