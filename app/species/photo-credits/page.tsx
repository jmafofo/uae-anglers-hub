import Link from 'next/link';
import { habitatPhotoCredits } from '@/lib/species-images';
import { fishSpecies } from '@/lib/species';
import { fishingSpots } from '@/lib/spots';
import { marinaBySlug } from '@/lib/marinas';
import commonsCredits from '@/lib/commons-credits.json';
import { getT } from '@/lib/i18n/server';

export const metadata = { title: 'Species photograph credits | UAEAngler' };

type CommonsCredit = { kind: 'species' | 'spot' | 'marina'; slug?: string; src: string; author: string; license: string; licenseUrl: string; source: string };

export default async function PhotoCredits() {
  const { t, dir } = await getT();
  const commons = Object.entries(commonsCredits as Record<string, CommonsCredit>);
  return (
    <main dir={dir} className="min-h-screen bg-slate-50 px-6 pb-16 pt-28 text-slate-900">
      <div className="mx-auto max-w-4xl">
        <Link href="/species" className="text-teal-800"><span className="inline-block rtl:rotate-180">←</span> {t('credits.back')}</Link>
        <h1 className="mt-6 font-serif text-4xl">{t('credits.title')}</h1>
        <p className="mt-4 text-slate-600">{t('credits.intro')}</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {Object.entries(habitatPhotoCredits).map(([slug, photo]) => (
            <article key={slug} className="rounded-xl border border-slate-200 bg-white p-5">
              <Link href={`/species/${slug}`} className="font-semibold text-teal-900">{fishSpecies.find(fish => fish.slug === slug)?.name ?? slug}</Link>
              <p className="mt-3 text-sm">{photo.author}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">{photo.caption}</p>
              <p className="mt-3 text-sm"><a href={photo.source} className="text-teal-800 underline">{t('credits.source_photo')}</a> · <a href={photo.licenseUrl} className="text-teal-800 underline">{photo.license}</a></p>
            </article>
          ))}
        </div>

        <h2 className="mt-14 font-serif text-3xl">{t('credits.film')}</h2>
        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          <li>{t('credits.film_jacks')}: Jun Ho Lee, <a className="text-teal-800 underline" href="https://www.pexels.com/video/vibrant-underwater-scene-with-tropical-fish-34660609/">{t('credits.clip', { n: 1 })}</a> · <a className="text-teal-800 underline" href="https://www.pexels.com/video/serene-underwater-journey-with-fish-35819828/">{t('credits.clip', { n: 2 })}</a>, <a className="text-teal-800 underline" href="https://www.pexels.com/license/">{t('credits.licence', { name: 'Pexels' })}</a></li>
          <li>{t('credits.film_school')}: <a className="text-teal-800 underline" href="https://mixkit.co/free-stock-video/school-of-fish-swimming-4291/">Mixkit</a>, <a className="text-teal-800 underline" href="https://mixkit.co/license/">{t('credits.licence', { name: 'Mixkit' })}</a></li>
        </ul>

        {commons.length > 0 && (
          <>
            <h2 className="mt-14 font-serif text-3xl">{t('credits.commons_title')}</h2>
            <p className="mt-3 text-slate-600">{t('credits.commons_intro')}</p>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {commons.map(([slug, credit]) => {
                const name = credit.kind === 'marina' ? marinaBySlug(credit.slug!)?.caption ?? slug : credit.kind === 'species'
                  ? fishSpecies.find(f => f.slug === slug)?.name ?? slug
                  : fishingSpots.find(s => s.slug === slug)?.name ?? slug;
                // Hidden spots and retired species keep their credit but no link (their pages are gone).
                const href = credit.kind === 'marina' ? `/charters/${credit.slug}` : credit.kind === 'species'
                  ? (fishSpecies.some(f => f.slug === slug) ? `/species/${slug}` : null)
                  : (fishingSpots.some(s => s.slug === slug) ? `/spots/${slug}` : null);
                return (
                  <article key={slug} className="rounded-xl border border-slate-200 bg-white p-5">
                    {href ? <Link href={href} className="font-semibold text-teal-900">{name}</Link> : <span className="font-semibold text-teal-900">{name}</span>}
                    <span className="ms-2 text-xs uppercase tracking-wide text-slate-600">{t(`credits.kind_${credit.kind}`)}</span>
                    <p className="mt-3 text-sm">{credit.author}</p>
                    <p className="mt-3 text-sm"><a href={credit.licenseUrl} className="text-teal-800 underline">{t('credits.source_license')}</a> · {credit.license}</p>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
