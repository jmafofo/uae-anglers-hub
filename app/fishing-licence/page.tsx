import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { publicMetadata, breadcrumbs, jsonLd } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import { intlLocale } from '@/lib/i18n/config';
import { RULES_CHECKED } from '@/lib/licence-rules';

// Step-by-step licence guide. Facts come from official pages only (u.ae, Abu Dhabi Media Office);
// fees are left out on purpose because no official page publishes them. Re-check with /regulations.
export const metadata = publicMetadata('/fishing-licence', 'How to Get a Fishing Licence in the UAE (2026)', 'How to get a recreational fishing licence in Abu Dhabi, Dubai, Ras Al Khaimah and the other emirates: who issues it, who can apply, and the rules that come with it.');

const SOURCES = [
  ['UAE Government (u.ae): Regulating fishing practices', 'https://u.ae/en/information-and-services/environment-and-energy/Nature-and-wildlife/regulating-fishing-practices'],
  ['Abu Dhabi Media Office: EAD decision regulating recreational fishing (2023)', 'https://www.mediaoffice.abudhabi/en/environment/environment-agency-abu-dhabi-issues-decision-to-regulate-recreational-fishing-and-fishing-competitions-in-the-emirate/'],
] as const;

export default async function FishingLicencePage() {
  const { t, dir, locale } = await getT();
  const date = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(RULES_CHECKED));
  const h2 = 'font-serif text-3xl text-[#15313f]';
  const p = 'mt-4 max-w-3xl leading-relaxed text-slate-700';
  return <main dir={dir} className="min-h-screen bg-white pb-16">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs([{ name: 'UAEAngler', path: '/' }, { name: 'UAE fishing rules', path: '/regulations' }, { name: 'Fishing licence', path: '/fishing-licence' }])) }} />
    <PageHero eyebrow={t('lic.eyebrow')} title={t('lic.title')} intro={t('lic.intro')} photo={{ src: '/strips/fujairah-marina.jpg', alt: t('charters.hero_alt'), caption: t('charters.hero_caption') }} />
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="mt-12">
        <h2 className={h2}>{t('lic.ad_h')}</h2>
        <ol className="mt-5 max-w-3xl list-decimal space-y-2 ps-6 text-slate-700">
          <li>{t('lic.ad_step_1')}</li><li>{t('lic.ad_step_2')}</li><li>{t('lic.ad_step_3')}</li><li>{t('lic.ad_step_4')}</li>
        </ol>
        <p className={p}>{t('lic.ad_who')}</p>
        <p className={p}>{t('lic.ad_rules')}</p>
      </section>
      <section className="mt-12">
        <h2 className={h2}>{t('lic.dxb_h')}</h2>
        <p className={p}>{t('lic.dxb_text')}</p>
      </section>
      <section className="mt-12">
        <h2 className={h2}>{t('lic.rak_h')}</h2>
        <p className={p}>{t('lic.rak_text')}</p>
      </section>
      <section className="mt-12">
        <h2 className={h2}>{t('lic.other_h')}</h2>
        <p className={p}>{t('lic.other_text')}</p>
      </section>
      <section className="mt-12 grid gap-5 md:grid-cols-3">
        {(['fees', 'charter', 'fines'] as const).map(k => <div key={k} className="rounded-2xl border border-slate-200 bg-[#f7faf9] p-6">
          <h2 className="font-semibold text-slate-900">{t(`lic.${k}_h`)}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{t(`lic.${k}_text`)}</p>
        </div>)}
      </section>
      <section className="mt-12">
        <h2 className="font-semibold text-slate-900">{t('lic.sources')}</h2>
        <ul className="mt-3 space-y-2 text-sm">{SOURCES.map(([name, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="text-teal-800 underline">{name}</a></li>)}</ul>
        <p className="mt-4 text-sm text-slate-600">{t('licence.checked', { date })}</p>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/regulations" className="coastal-button">{t('licence.link')}</Link><Link href="/spots" className="coastal-button secondary">{t('lic.find_spot')}</Link></div>
      </section>
    </div>
  </main>;
}
