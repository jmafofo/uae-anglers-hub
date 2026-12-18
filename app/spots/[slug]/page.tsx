import { localizeSpot, localizeSpotTips } from '@/lib/i18n/content';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { MapPin, Fish, Clock, Building2, ArrowLeft, Navigation, BookOpen, Images, Car, Smartphone, Users } from 'lucide-react';
import commonsCredits from '@/lib/commons-credits.json';
import SpotPhoto from '@/components/SpotPhoto';
import { fishingSpots, getSpotPhoto, isConfirmed, getNearbyPhoto, getSpotGallery, getSpotFishingTips, getSpotVideos } from '@/lib/spots';
import { CreatorWaypoints } from '@/components/CreatorWaypoints';
import Byline from '@/components/Byline';
import { AdSlot } from '@/components/AdSlot';
import { BiteForecast } from '@/components/BiteForecast';
import { approvedSpotPhotos, recentCatchesAt } from '@/lib/field-data-db';
import { getT } from '@/lib/i18n/server';
import { accessLabel } from '@/lib/i18n/access';
import { findGuideSpot } from '@/lib/community-spots';
import { directionsLinks, walkMetres, isBoatSpot } from '@/lib/spot-guide';
import { licenceKey } from '@/lib/licence-rules';
import { speciesHref } from '@/lib/species-links';
import { placeName } from '@/lib/i18n/place';
import { localizedMetadata } from '@/lib/seo-locale';
import { emirates } from '@/lib/spots';
import { ShieldCheck } from 'lucide-react';

interface PageProps {
  params: Promise<{ slug: string }>;
}

// Anglers' photos and recent catches change, so the page is rebuilt every 10 minutes.
export const revalidate = 600;

export async function generateStaticParams() {
  return fishingSpots.map((spot) => ({ slug: spot.slug }));
}

// Custom SEO descriptions for high-priority spots
const CUSTOM_DESCRIPTIONS: Record<string, string> = {
  'hameem-beach':
    'Hameem Beach is one of Abu Dhabi\'s best-kept fishing secrets — a pristine, uncrowded shoreline with crystal-clear water, minimal fishing pressure, and excellent catches of Hammour, Kingfish, Barracuda, Trevally and Emperor Fish. Ideal for camping and night fishing. GPS coordinates and access guide included.',
  'al-zorah-nature-reserve':
    'Al Zorah Nature Reserve in Ajman is a stunning mangrove fishing destination home to flamingos, Mullet, Trevally, Barracuda and Sea Bass. Fish the flats at high tide by kayak or from shore. One of the most scenic fishing spots in the UAE.',
  'al-mamzah-beach':
    'Al Mamzah Beach on the Dubai-Sharjah border offers sheltered, calm water and year-round fishing for Kingfish, Queenfish, Trevally and Bream. A family-friendly public beach park with excellent early morning sessions.',
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const spot = await findGuideSpot(slug);
  if (!spot) return {};

  const { t, locale } = await getT();
  const name = (await localizeSpot(spot, locale)).name;
  const emirate = placeName(t, spot.emirate);
  const catches = spot.species.slice(0, 4).join(', ');
  // The catch list is stored in English, so only English descriptions carry it.
  const description = locale === 'en'
    ? CUSTOM_DESCRIPTIONS[slug] ?? (catches ? t('seo.spot_desc_catches', { name, emirate, catches }) : t('seo.spot_desc', { name, emirate }))
    : t('seo.spot_desc', { name, emirate });
  // An angler's spot with no translation has only its English page.
  const translated = !spot.community || locale === 'en' || !!spot.translations?.ar;
  const m = await localizedMetadata(`/spots/${spot.slug}`, t('seo.spot_title', { name, emirate }), description, undefined, translated);
  const ogImageUrl = `https://uaeangler.com/api/og?title=${encodeURIComponent(`${spot.name} — ${spot.emirate}`)}&subtitle=${encodeURIComponent(`Fishing spot in ${spot.emirate}, UAE`)}`;

  return {
    title: m.title,
    description,
    alternates: m.alternates,
    openGraph: {
      siteName: 'UAEAngler',
      type: 'website',
      locale: m.openGraph?.locale,
      title: `${name} — ${emirate}`,
      description,
      url: m.alternates?.canonical as string,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${spot.name} — UAE Fishing Spot`,
        },
      ],
    },
  };
}

export default async function SpotPage({ params }: PageProps) {
  const { slug } = await params;
  const spot = await findGuideSpot(slug);
  if (!spot) notFound();

  // Drive to where the car is left (or the boat launched) when someone marked it; otherwise to the spot itself.
  const driveTo = spot.parking ?? spot;
  const links = directionsLinks(driveTo);
  const confirmed = spot.community || isConfirmed(spot.slug);
  const byBoat = isBoatSpot(spot.accessType);
  const shown = getSpotPhoto(spot.slug) ?? getNearbyPhoto(spot.slug)?.src;
  const credit = Object.values(commonsCredits).find(c => c.src === shown);
  const gallery = getSpotGallery(spot.slug); // extra photos beyond the hero
  const [anglerPhotos, recent] = await Promise.all([approvedSpotPhotos(spot.slug, 12).catch(() => []), recentCatchesAt(spot.slug).catch(() => [])]);

  const pageUrl = `https://uaeangler.com/spots/${spot.slug}`;
  const emirateName = emirates.find(e => e === spot.emirate);
  const emirateSlug = emirateName?.toLowerCase().replaceAll(' ', '-');
  const { t, dir, locale } = await getT();
  const text = await localizeSpot(spot, locale);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Place',
        name: spot.name,
        description: text.description ?? `Fishing spot in ${spot.emirate}, UAE. Species: ${spot.species.join(', ')}.`,
        image: getSpotPhoto(spot.slug) ? `https://uaeangler.com${getSpotPhoto(spot.slug)}` : undefined,
        ...(confirmed && { geo: {
          '@type': 'GeoCoordinates',
          latitude: spot.latitude,
          longitude: spot.longitude,
        } }),
        address: {
          '@type': 'PostalAddress',
          addressRegion: spot.emirate,
          addressCountry: 'AE',
        },
        url: pageUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: 'https://uaeangler.com',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Fishing Spots',
            item: 'https://uaeangler.com/spots',
          },
          ...(emirateSlug ? [{
            '@type': 'ListItem',
            position: 3,
            name: `Fishing in ${spot.emirate}`,
            item: `https://uaeangler.com/fishing/${emirateSlug}`,
          }] : []),
          {
            '@type': 'ListItem',
            position: emirateSlug ? 4 : 3,
            name: spot.name,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <div dir={dir} className="min-h-screen pb-16">
      {/* Hero image */}
      <div className="relative w-full h-72 sm:h-[420px] pt-14">
        <SpotPhoto spot={spot} priority sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#15313f]/95 via-[#15313f]/35 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 px-4 pb-6 max-w-3xl mx-auto">
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-4 text-sm">
            <Link href="/spots" className="inline-flex items-center gap-1.5 text-slate-100 hover:text-white transition-colors">
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('spot.all_spots')}
            </Link>
            {emirateSlug && emirateName && <Link href={`/fishing/${emirateSlug}`} className="text-slate-100 underline underline-offset-2 hover:text-white">{t('emirate.title', { name: placeName(t, emirateName) })}</Link>}
          </nav>
          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-white drop-shadow-lg">{text.name}</h1>
          <p className="text-slate-100 text-sm mt-1 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{t('spot.guide_subtitle', { emirate: placeName(t, spot.emirate) })}</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 pt-8">
        {/* Badges + GPS */}
        <div className="mb-8">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className="text-xs bg-teal-500/10 text-teal-800 border border-teal-500/20 px-3 py-1 rounded-full">
              {accessLabel(t, spot.accessType)}
            </span>
            {spot.community && <span className="inline-flex items-center gap-1 text-xs bg-amber-50 text-amber-900 border border-amber-300 px-3 py-1 rounded-full"><Users className="w-3 h-3" />{t('guide.added_by_anglers')}</span>}
          </div>
          {confirmed ? <p className="text-slate-600 text-sm">GPS: <span dir="ltr">{spot.latitude}, {spot.longitude}</span></p> : <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">{t('spot.unconfirmed')} <Link href="/contact" className="underline">{t('spot.tell_us')}</Link></p>}
        </div>

        {credit && <p className="mb-6 text-xs text-slate-600">{t('spot.photo_by', { author: credit.author })} · <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">Wikimedia Commons, {credit.license}</a>. {t('spot.resized')}</p>}

        {/* How to get there */}
        {confirmed && <section className="mb-10 p-5 rounded-xl bg-white border border-slate-200">
          <h2 className="flex items-center gap-2 font-semibold text-[#15313f]"><Navigation className="w-4 h-4 text-teal-800" />{t('guide.how_to_get_there')}</h2>
          <ol className="mt-3 space-y-2 text-sm text-slate-700 list-decimal ps-5">
            {spot.parking
              ? <li>{t(spot.parking.kind === 'launch' ? 'guide.step_drive_launch' : 'guide.step_drive_parking')}</li>
              : <li>{t(byBoat ? 'guide.step_drive_marina' : 'guide.step_drive_spot')}</li>}
            {spot.parking && <li>{t(spot.parking.kind === 'launch' ? 'guide.step_boat_from_launch' : 'guide.step_walk', { m: walkMetres(spot, spot.parking) })}</li>}
            {text.access && <li>{text.access}</li>}
            <li>{t('guide.step_app')}</li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={links.google} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold transition-colors">
              <Car className="w-4 h-4" />{t('guide.directions_google')}
            </a>
            <a href={links.waze} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:border-teal-700 text-slate-700 hover:text-[#15313f] text-sm font-semibold transition-colors">
              <Navigation className="w-4 h-4" />{t('spot.open_waze')}
            </a>
            <a href={links.apple} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:border-teal-700 text-slate-700 hover:text-[#15313f] text-sm font-semibold transition-colors">
              <Navigation className="w-4 h-4" />{t('guide.directions_apple')}
            </a>
            {!spot.community && <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot.name}, ${spot.emirate}, UAE`)}`}
              target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:border-teal-700 text-slate-700 hover:text-[#15313f] text-sm font-semibold transition-colors"
            >
              <Images className="w-4 h-4" />
              {t('spot.google_reviews')}
            </a>}
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs text-slate-600"><Smartphone className="w-4 h-4 shrink-0" /><span>{t('guide.app_note')} <Link href="/ocean-sentinel" className="underline">{t('guide.get_app')}</Link></span></p>
        </section>}

        {/* Photo gallery — only shown when 2+ local photos exist */}
        {gallery.length > 1 && (
          <div className="mb-10">
            <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-3">{t('spot.photos')}</h2>
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 snap-x snap-mandatory">
              {gallery.map((src, i) => (
                <div
                  key={src}
                  className="relative shrink-0 w-64 h-44 rounded-xl overflow-hidden snap-start"
                >
                  <Image
                    src={src}
                    alt={t('spot.photo_alt', { name: spot.name, n: i + 1 })}
                    fill
                    sizes="256px"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Anglers' photos — sent from Ocean Sentinel and checked before they appear */}
        {anglerPhotos.length > 0 && (
          <div className="mb-10">
            <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-3">{t('field.angler_photos')}</h2>
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 snap-x snap-mandatory">
              {anglerPhotos.map((p) => (
                <figure key={p.id} className="shrink-0 w-64 snap-start">
                  <div className="relative h-44 rounded-xl overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.caption || t('field.angler_photo_alt', { name: spot.name })} loading="lazy" className="h-full w-full object-cover" />
                  </div>
                  <figcaption className="mt-1.5 text-xs text-slate-600">{p.caption && <span className="block text-slate-700">{p.caption}</span>}{p.username ? t('field.photo_by', { name: p.username }) : t('field.photo_by_angler')}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        )}

        {/* What anglers caught here lately — species and counts only, never places or times */}
        {recent.length > 0 && (
          <div className="mb-10 p-5 rounded-xl bg-white border border-slate-200">
            <h2 className="font-semibold text-[#15313f]">{t('field.caught_recently')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('field.caught_recently_note')}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {recent.map(r => <li key={r.species} className="rounded-full bg-teal-50 px-3 py-1.5 text-sm text-teal-900">{r.species}{r.count > 1 && <span className="text-teal-700"> × {r.count}</span>}</li>)}
            </ul>
          </div>
        )}

        {/* Info grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10">
          {/* Species */}
          <div className="p-5 rounded-xl bg-white border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-4 h-4 text-teal-800" />
              <h2 className="font-semibold text-[#15313f]">{t('spot.species_here')}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {spot.species.length === 0 && <p className="text-slate-700 text-sm">{t('guide.not_known_yet')}</p>}
              {spot.species.map((s) => {
                const href = speciesHref(s);
                const cls = 'text-xs bg-teal-500/10 text-teal-800 border border-teal-500/20 px-2.5 py-1 rounded-full';
                return href
                  ? <Link key={s} href={href} className={`${cls} underline-offset-2 hover:underline`}>{s}</Link>
                  : <span key={s} className={cls}>{s}</span>;
              })}
            </div>
          </div>

          {/* Best time */}
          <div className="p-5 rounded-xl bg-white border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-teal-800" />
              <h2 className="font-semibold text-[#15313f]">{t('spot.best_time')}</h2>
            </div>
            <p className="text-slate-700 text-sm leading-relaxed">{text.bestTime || t('guide.not_known_yet')}</p>
          </div>

          {/* Access */}
          <div className="p-5 rounded-xl bg-white border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-4 h-4 text-teal-800" />
              <h2 className="font-semibold text-[#15313f]">{t('spot.access')}</h2>
            </div>
            <p className="text-slate-700 text-sm">{text.access || t('guide.not_known_yet')}</p>
          </div>

          {/* Facilities */}
          <div className="p-5 rounded-xl bg-white border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="w-4 h-4 text-teal-800" />
              <h2 className="font-semibold text-[#15313f]">{t('spot.facilities')}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {text.facilities.length === 0 && <p className="text-slate-700 text-sm">{t('guide.not_known_yet')}</p>}
              {text.facilities.map((f) => (
                <span
                  key={f}
                  className="text-xs bg-white text-slate-600 border border-slate-200 px-2.5 py-1 rounded-full"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Licence: which rule applies where this spot is */}
        <div className="mb-10 p-5 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-teal-800" />
            <h2 className="font-semibold text-[#15313f]">{t('spot.licence_title')}</h2>
          </div>
          <p className="text-slate-700 text-sm leading-relaxed">{t(licenceKey(spot.emirate))}</p>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium"><Link href="/fishing-licence" className="text-teal-800 underline">{t('lic.how_link')}</Link><Link href="/regulations" className="text-teal-800 underline">{t('licence.link')}</Link></p>
        </div>

        <BiteForecast lat={spot.latitude} lon={spot.longitude} name={spot.name} slug={spot.slug} />

        {/* About this spot */}
        {text.description && (
          <div className="mb-10">
            <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-3">{t('spot.about')}</h2>
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <p className="text-slate-700 text-sm leading-relaxed">
                {text.description}
              </p>
            </div>
          </div>
        )}

        {/* Fishing tips */}
        <div className="mb-10">
          <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-3">{t('spot.tips')}</h2>
          <div className="p-5 rounded-xl bg-white border border-slate-200">
            <p className="text-slate-700 text-sm leading-relaxed">
              {await localizeSpotTips(spot.slug, getSpotFishingTips(spot), locale)}
            </p>
          </div>
        </div>

        {/* Videos filmed at this spot */}
        {getSpotVideos(spot.slug).map(v => (
          <div key={v.id} className="mb-10">
            <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-3">{t('spot.video')}</h2>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="aspect-video">
                <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0`} title={`${v.title} — ${v.creator}`} loading="lazy" className="h-full w-full border-0" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
              </div>
              <p className="px-4 py-3 text-sm text-slate-700">
                <span className="font-medium">{v.title}</span>{' · '}
                <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener noreferrer" className="text-teal-800 underline">{t('videos.on_youtube', { creator: v.creator })}</a>
              </p>
            </div>
          </div>
        ))}

        <Byline sources="Local angler reports, MOCCAE access guidance" reviewedAt="June 2026" />

        {/* CTA */}
        <div className="p-6 rounded-xl bg-gradient-to-br from-teal-50 to-transparent border border-teal-500/20 text-center">
          <h3 className="font-bold text-[#15313f] mb-2">{t('spot.cta_title')}</h3>
          <p className="text-slate-600 text-sm mb-5">
            {t('spot.cta_text')}
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-6 py-3 rounded-lg font-semibold text-sm transition-colors"
          >
            {t('spot.cta_button')}
          </Link>
        </div>

        {/* Sponsored placement — emirate-targeted */}
        <div className="mt-8">
          <AdSlot placement="spot_sidebar" context={{ emirate: spot.emirate }} />
        </div>

        {/* Community pins + creator chips */}
        <CreatorWaypoints slug={slug} />

        {/* Structured data for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      </div>
    </div>
  );
}
