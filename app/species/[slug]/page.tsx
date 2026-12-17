import { localizeSpecies, localizeSpot } from '@/lib/i18n/content';
import { placeName } from '@/lib/i18n/place';
import { spotsForSpecies, speciesSlugForAlias } from '@/lib/species-links';
import { emirates } from '@/lib/spots';
import ShareLinks from '@/components/ShareLinks';
import { SITE_URL } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import commonsCredits from '@/lib/commons-credits.json';
import { notFound, permanentRedirect } from 'next/navigation';
import { loadDiscoveredBySlug } from '@/lib/field-data-db';
import { DiscoveredDetail } from '@/components/DiscoveredSpecies';
import { intlLocale } from '@/lib/i18n/config';
import { Fish, ChevronRight, MapPin, Ruler, Weight, Layers, AlertTriangle, BookOpen } from 'lucide-react';
import { fishSpecies, getSpeciesBySlug, getRelatedSpecies } from '@/lib/species';
import speciesPhotos, { habitatPhotoCredits } from '@/lib/species-images';
import ResearchPanel from './ResearchPanel';
import RegulationAlert from './RegulationAlert';
import Byline from '@/components/Byline';
import { getT } from '@/lib/i18n/server';
import { localizedMetadata } from '@/lib/seo-locale';
import { vocab } from '@/lib/i18n/vocab';

interface PageProps {
  params: Promise<{ slug: string }>;
}

// New species confirmed from anglers' reports appear without a rebuild.
export const revalidate = 3600;

export async function generateStaticParams() {
  return fishSpecies.map((s) => ({ slug: s.slug }));
}

const ARABIC = /[\u0600-\u06FF]/;
const squash = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The names UAE anglers search by, in English: "Kingfish / Kanaad" for the narrowbarred Spanish mackerel. */
function searchedNames(species: { name: string; aliases?: string[] }): string[] {
  const own = squash(species.name);
  const out: string[] = [];
  for (const a of species.aliases ?? []) {
    const k = squash(a);
    if (!k || ARABIC.test(a) || own.includes(k) || out.some(o => squash(o) === k)) continue;
    out.push(a);
  }
  return out.slice(0, 2);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const species = getSpeciesBySlug(slug);
  if (!species) {
    const found = await loadDiscoveredBySlug(slug);
    return found ? { title: `${found.name} (${found.scientificName}) — recorded by UAE anglers`, description: found.description || undefined, alternates: { canonical: `https://uaeangler.com/species/${found.slug}` } } : {};
  }

  const { t, locale } = await getT();
  const text = await localizeSpecies(species, locale);
  const names = searchedNames(species);
  let title: string;
  let description: string;
  if (locale === 'en') {
    // Lead with the names people type ("Kingfish"), then the standard name and the Arabic one.
    title = names.length ? `${names.join(' / ')} (${species.name})` : `${species.name} (${species.scientificName})`;
    if (species.localName && title.length + species.localName.length < 64) title += ` — ${species.localName}`;
    const aka = names.length ? `Also called ${names.join(', ')}${species.localName ? ` (Arabic: ${species.localName})` : ''}. ` : '';
    description = `${aka}${species.description} Found in: ${species.regions.join(', ')}. Conservation status: ${species.conservationStatus}.`;
  } else {
    const shown = locale === 'ar' && species.localName ? `${species.localName} (${species.name})` : species.name;
    title = t('seo.species_title', { name: shown });
    description = text.description;
  }
  const m = await localizedMetadata(`/species/${species.slug}`, title, description);
  const ogImageUrl = `https://uaeangler.com/api/og?title=${encodeURIComponent(species.name)}&subtitle=${encodeURIComponent(species.scientificName)}`;

  return {
    title: m.title,
    description,
    alternates: m.alternates,
    openGraph: {
      siteName: 'UAEAngler',
      type: 'website',
      locale: m.openGraph?.locale,
      title: m.title as string,
      description: text.description,
      url: m.alternates?.canonical as string,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${species.name} — UAE Fish Species`,
        },
      ],
    },
  };
}

export default async function SpeciesDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const species = getSpeciesBySlug(slug);
  if (!species) {
    // Species confirmed from anglers' reports have their own simpler page.
    const found = await loadDiscoveredBySlug(slug);
    if (!found) {
      // A common name or misspelling in the address (/species/kingfish, /species/hamour) goes to the species' page.
      const to = speciesSlugForAlias(slug);
      if (to) permanentRedirect(`/species/${to}`);
      notFound();
    }
    const { t, dir, locale } = await getT();
    const firstSeen = new Date(found.firstSeenAt).toLocaleDateString(intlLocale(locale), { month: 'long', year: 'numeric' });
    return <DiscoveredDetail s={found} t={t} dir={dir} firstSeen={firstSeen} locale={locale} />;
  }
  const { t, dir, locale } = await getT();
  const text = await localizeSpecies(species, locale);

  const related = getRelatedSpecies(species);
  const spots = await Promise.all(spotsForSpecies(species.slug).map(async spot => ({ spot, name: (await localizeSpot(spot, locale)).name })));
  const credit = habitatPhotoCredits[species.slug];
  const heroPhoto = (speciesPhotos as Record<string, string[]>)[species.slug]?.[0];
  const commonsCredit = heroPhoto ? Object.values(commonsCredits).find(c => c.src === heroPhoto) : undefined;

  const pageUrl = `https://uaeangler.com/species/${species.slug}`;
  const photoUrl = heroPhoto ? `https://uaeangler.com${heroPhoto}` : undefined;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Taxon',
        name: species.name,
        alternateName: species.scientificName,
        description: text.description,
        url: pageUrl,
        ...(photoUrl && { image: photoUrl }),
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
            name: 'Fish Species',
            item: 'https://uaeangler.com/species',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: species.name,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <div dir={dir} className="min-h-screen">
        <header className="bg-[#edf4f3] px-4 pb-10 pt-24 text-[#182e3c] sm:pb-14">
          <div className="mx-auto max-w-7xl">
            <nav aria-label="Breadcrumb" className="mb-7 flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <Link href="/species" className="hover:text-teal-800">{t('spp.breadcrumb')}</Link>
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              <span>{species.name}</span>
            </nav>
            <div className="grid items-center gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
              <figure className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                {heroPhoto ? <a href={heroPhoto} target="_blank" rel="noopener noreferrer" aria-label={t('spp.open_photo_aria', { name: species.name })} className="relative block aspect-[4/3] sm:aspect-[3/2] focus-visible:outline-4 focus-visible:outline-teal-700">
                  <Image src={heroPhoto} alt={species.name} fill preload sizes="(max-width:1024px) 100vw, 780px" className="object-contain p-4 sm:p-6" />
                </a> : <div className="flex aspect-[3/2] flex-col items-center justify-center gap-4 p-8 text-center text-slate-600"><p>{t('spp.no_photo')}</p></div>}
                <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-4 text-sm text-slate-600">
                  <span>{heroPhoto ? t('spp.photo_caption') : t('spp.reference_photo')}</span>
                  {heroPhoto && <a href={heroPhoto} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-800 underline underline-offset-4">{t('spp.view_full')}</a>}
                  {!credit && commonsCredit && <span className="w-full text-xs leading-relaxed">{t('spp.photo_by', { author: commonsCredit.author })} · <a href={commonsCredit.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">Wikimedia Commons, {commonsCredit.license}</a>. {t('spp.resized')}</span>}
                  {credit && <span className="w-full text-xs leading-relaxed">{t('spp.photo_by', { author: credit.author })} · <a href={credit.source} target="_blank" rel="noopener noreferrer" className="underline">{t('spp.original_source')}</a> · <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{credit.license}</a>. {t('spp.original_uncropped')}</span>}
                </figcaption>
              </figure>
              <div className="min-w-0">
                <p className="coastal-eyebrow">{species.family} · {vocab(t, 'habitat', species.habitatCategory)}</p>
                <h1 className="mt-4 font-serif text-4xl leading-tight sm:text-5xl">{species.name}</h1>
                <p className="mt-3 text-lg italic text-slate-600">{species.scientificName}</p>
                <p className="mt-5 text-xl text-teal-800" dir="auto">{species.localName || t('species.local_name_pending')}</p>
                {!!species.aliases?.length && <p className="mt-4 text-sm leading-relaxed text-slate-600">{t('species.also_known_as', { names: species.aliases.join(' · ') })}</p>}
                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700">{vocab(t, 'status', species.conservationStatus)}</span>
                  {species.dangerLevel !== 'none' && <span className="flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-900"><AlertTriangle size={16} />{vocab(t, 'danger', species.dangerLevel)}</span>}
                </div>
                {species.conservationScope && <p className="mt-3 text-xs text-slate-600">{species.conservationScope}</p>}
                <ShareLinks className="mt-6" text={t('spp.share_text', { name: `${species.name}${species.localName ? ` (${species.localName})` : ''}` })} url={`${SITE_URL}/species/${species.slug}`} />
              </div>
            </div>
            {((speciesPhotos as Record<string, string[]>)[species.slug]?.length ?? 0) > 1 && <div className="mt-6 flex flex-wrap gap-4" aria-label={t('spp.more_photos')}>
              {(speciesPhotos as Record<string, string[]>)[species.slug].slice(1).map((photo, index) => <a key={photo} href={photo} target="_blank" rel="noopener noreferrer" className="relative block h-32 w-48 rounded-xl border border-slate-200 bg-white" aria-label={t('spp.open_extra_photo_aria', { n: index + 2, name: species.name })}><Image src={photo} alt={t('spp.extra_photo_alt', { n: index + 2, name: species.name })} fill sizes="192px" className="object-contain p-3" /></a>)}
            </div>}
          </div>
        </header>

        <div className="max-w-4xl mx-auto px-4 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main content */}
            <div className="lg:col-span-2 space-y-8">
              {/* Regulations — server component, shows only if rules exist */}
              <RegulationAlert slug={species.slug} />

              {/* Description */}
              <section>
                <p className="text-slate-700 text-lg leading-relaxed">{text.description}</p>
              </section>

              {/* Stats grid */}
              <section>
                <h2 className="text-lg font-semibold text-[#15313f] mb-4">{t('spp.stats')}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-white border border-slate-200">
                    <Ruler className="w-4 h-4 text-teal-800 mb-2" />
                    <p className="text-xs text-slate-600 mb-1">{t('spp.max_length')}</p>
                    <p className="text-[#15313f] font-semibold">{species.maxSizeCm === null ? t('vocab.edibility_not_verified') : `${species.maxSizeCm} cm`}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-white border border-slate-200">
                    <Weight className="w-4 h-4 text-teal-800 mb-2" />
                    <p className="text-xs text-slate-600 mb-1">{t('spp.max_weight')}</p>
                    <p className="text-[#15313f] font-semibold">{species.maxWeightKg === null ? t('vocab.edibility_not_verified') : `${species.maxWeightKg} kg`}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-white border border-slate-200">
                    <Layers className="w-4 h-4 text-teal-800 mb-2" />
                    <p className="text-xs text-slate-600 mb-1">{t('spp.depth')}</p>
                    <p className="text-[#15313f] font-semibold">{species.depth}</p>
                  </div>
                </div>
              </section>

              {/* Diet */}
              <section>
                <h2 className="text-lg font-semibold text-[#15313f] mb-2">{t('spp.diet')}</h2>
                <p className="text-slate-600">{species.diet}</p>
              </section>

              {/* Habitat */}
              <section>
                <h2 className="text-lg font-semibold text-[#15313f] mb-2">{t('species.habitat')}</h2>
                <p className="text-slate-600">{text.habitat}</p>
              </section>

              {/* Local name */}
              {species.localName && (
                <section>
                  <h2 className="text-lg font-semibold text-[#15313f] mb-2">{t('spp.local_name')}</h2>
                  <p className="text-slate-600 text-xl" dir="auto">{species.localName}</p>
                </section>
              )}

              {/* Fun facts */}
              {text.funFacts.length > 0 && <section>
                <h2 className="text-lg font-semibold text-[#15313f] mb-4">{t('spp.fun_facts')}</h2>
                <ul className="space-y-3">
                  {text.funFacts.map((fact, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-800 text-xs font-bold shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <p className="text-slate-700 text-sm leading-relaxed">{fact}</p>
                    </li>
                  ))}
                </ul>
              </section>}

              {/* Research papers */}
              <ResearchPanel slug={species.slug} />

              {/* Regions */}
              <section>
                <h2 className="text-lg font-semibold text-[#15313f] mb-3">{t('spp.found_in')}</h2>
                <div className="flex flex-wrap gap-2">
                  {species.regions.map((r) => {
                    const cls = 'flex items-center gap-1.5 text-sm text-slate-700 bg-white border border-slate-200 px-3 py-1 rounded-full';
                    return emirates.includes(r)
                      ? <Link key={r} href={`/fishing/${r.toLowerCase().replaceAll(' ', '-')}`} className={`${cls} hover:border-teal-600 hover:text-teal-800`}><MapPin className="w-3 h-3 text-teal-800" />{placeName(t, r)}</Link>
                      : <span key={r} className={cls}><MapPin className="w-3 h-3 text-teal-800" />{r}</span>;
                  })}
                </div>
              </section>

              {spots.length > 0 && <section>
                <h2 className="text-lg font-semibold text-[#15313f] mb-3">{t('spp.where_spots')}</h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {spots.map(({ spot, name }) => (
                    <li key={spot.slug}><Link href={`/spots/${spot.slug}`} className="flex items-center gap-1.5 text-teal-800 underline underline-offset-2"><MapPin className="w-3.5 h-3.5 shrink-0" />{name}<span className="text-slate-500 no-underline">· {placeName(t, spot.emirate)}</span></Link></li>
                  ))}
                </ul>
              </section>}
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Quick info */}
              <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
                <h3 className="font-semibold text-[#15313f]">{t('spp.quick_info')}</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('spp.family')}</span>
                    <span className="text-slate-700">{species.family}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('species.habitat')}</span>
                    <span className="text-slate-700">{vocab(t, 'habitat', species.habitatCategory)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('species.edibility')}</span>
                    <span className={`font-medium ${
                      species.edibility === 'Excellent' ? 'text-teal-800' :
                      species.edibility === 'Good' ? 'text-teal-800' :
                      species.edibility === 'Fair' ? 'text-yellow-800' :
                      'text-red-700'
                    }`}>{vocab(t, 'edibility', species.edibility)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('spp.coast')}</span>
                    <span className="text-slate-700">{vocab(t, 'coast', species.coast)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('spp.danger')}</span>
                    <span className={`font-medium ${species.dangerLevel === 'none' ? 'text-slate-600' : 'text-orange-700'}`}>
                      {vocab(t, 'danger', species.dangerLevel)}
                    </span>
                  </div>
                </div>
              </div>

              {/* CTA */}
              <div className="p-5 rounded-xl bg-teal-500/5 border border-teal-500/20">
                <BookOpen className="w-6 h-6 text-teal-800 mb-3" />
                <h3 className="font-semibold text-[#15313f] mb-1">{t('spp.caught_one', { name: species.name })}</h3>
                <p className="text-slate-600 text-sm mb-4">{t('spp.log_text')}</p>
                <Link
                  href="/log-catch"
                  className="block text-center bg-[#23675e] hover:bg-[#174e47] text-white font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors"
                >
                  {t('spp.log_button')}
                </Link>
              </div>
            </div>
          </div>

          {/* Related species */}
          {related.length > 0 && (
            <section className="mt-12">
              <h2 className="text-xl font-bold text-[#15313f] mb-6">{t('spp.related', { family: species.family })}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/species/${r.slug}`}
                    className="group p-4 rounded-xl bg-white border border-slate-200 hover:border-teal-500/40 transition-all"
                  >
                    <h3 className="font-medium text-[#15313f] group-hover:text-teal-800 transition-colors text-sm">
                      {r.name}
                    </h3>
                    <p className="text-slate-600 text-xs italic">{r.scientificName}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {species.sources && <section className="mb-6 rounded-xl border border-slate-200 p-5">
            <h2 className="font-semibold text-[#15313f] mb-3">{t('spp.references')}</h2>
            <ul className="space-y-2">{species.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="text-sm text-teal-800 underline underline-offset-4">{source.title}</a></li>)}</ul>
            <p className="mt-3 text-xs text-slate-600">{t('spp.names_note')}</p>
          </section>}
          <Byline sources={species.sources ? 'See linked references above' : 'MOCCAE, EAD, FAO species profiles'} reviewedAt={species.reviewedAt ?? 'June 2026'} />
        </div>
      </div>
    </>
  );
}
