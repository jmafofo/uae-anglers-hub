import { intlLocale } from '@/lib/i18n/config';
import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, MessageSquare, Camera } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import GoogleAd from '@/components/GoogleAd';

export async function generateMetadata(): Promise<Metadata> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: catches } = await supabase
    .from('catches')
    .select('id')
    .eq('is_public', true)
    .order('caught_at', { ascending: false })
    .limit(1);

  const isEmpty = !catches || catches.length === 0;

  return {
    title: 'UAE Angler Catches — Community Catch Feed',
    description:
      'Browse the latest catches from UAE anglers. Hammour, Kingfish, Barracuda, Trevally and more from Dubai, Abu Dhabi, RAK, Fujairah and across the Emirates.',
    ...(isEmpty && { robots: { index: false, follow: true } }),
  };
}

export const revalidate = 60;

interface Catch {
  id: string;
  species: string;
  weight_kg: number | null;
  length_cm: number | null;
  location_name: string | null;
  emirate: string | null;
  photo_url: string | null;
  photo_urls: string[] | null;
  caught_at: string;
  bait: string | null;
  comment_count: number | null;
  profiles: { display_name: string; username: string } | null;
}

export default async function CatchesPage() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: catches } = await supabase
    .from('catches')
    .select('*, profiles(display_name, username)')
    .eq('is_public', true)
    .order('caught_at', { ascending: false })
    .limit(50);

  const { t, dir, locale } = await getT();
  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-serif tracking-tight text-[#15313f] mb-1">{t('catches.title')}</h1>
            <p className="text-slate-600">{t('catches.subtitle')}</p>
          </div>
          <Link
            href="/log-catch"
            className="flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors"
          >
            <Camera className="w-4 h-4" />
            {t('catches.log_yours')}
          </Link>
        </div>

        {/* Google Ad */}
        <div className="mb-8 max-w-md">
          <GoogleAd format="rectangle" />
        </div>

        {!catches || catches.length === 0 ? (
          <div className="text-center py-24 text-slate-600">
            <Camera className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="text-lg mb-2">{t('catches.none')}</p>
            <p className="text-sm mb-6">{t('catches.be_first')}</p>
            <Link
              href="/log-catch"
              className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-5 py-3 rounded-lg font-semibold text-sm"
            >
              {t('catches.log_a')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {(catches as Catch[]).filter((c) => Boolean(c.species?.trim())).map((c) => (
              <Link
                key={c.id}
                href={`/catches/${c.id}`}
                className="block rounded-xl bg-white border border-slate-200 hover:border-teal-500/30 transition-colors overflow-hidden"
              >
                {(c.photo_urls?.[0] ?? c.photo_url) && (
                  <div className="w-full h-44 bg-slate-100 overflow-hidden relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.photo_urls?.[0] ?? c.photo_url!}
                      alt={c.species}
                      className="w-full h-full object-cover"
                    />
                    {(c.photo_urls?.length ?? 0) > 1 && (
                      <span className="absolute top-2 end-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
                        +{(c.photo_urls!.length - 1)}
                      </span>
                    )}
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-semibold text-[#15313f]">{c.species}</p>
                      {c.weight_kg && (
                        <p className="text-teal-800 text-sm font-medium">{c.weight_kg} kg</p>
                      )}
                    </div>
                    <span className="text-xs text-slate-600 shrink-0 ms-2">
                      {new Date(c.caught_at).toLocaleDateString(locale === 'en' ? 'en-AE' : intlLocale(locale), {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </div>

                  {c.location_name && (
                    <p className="text-xs text-slate-600 flex items-center gap-1 mb-1">
                      <MapPin className="w-3 h-3" />
                      {c.location_name}
                      {c.emirate && `, ${c.emirate}`}
                    </p>
                  )}
                  {c.bait && (
                    <p className="text-xs text-slate-600">{t('catches.bait', { bait: c.bait })}</p>
                  )}

                  <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                    {c.profiles ? (
                      <span className="flex items-center gap-2 group">
                        <div className="w-6 h-6 rounded-full bg-teal-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                          {c.profiles.display_name?.[0]?.toUpperCase()}
                        </div>
                        <span className="text-xs text-slate-600 group-hover:text-teal-800 transition-colors">
                          {c.profiles.display_name}
                        </span>
                      </span>
                    ) : <span />}
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <MessageSquare className="w-3 h-3" /> {c.comment_count ?? 0}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
