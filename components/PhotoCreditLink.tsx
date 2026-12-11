'use client';
import Link from 'next/link';
import { useT } from '@/components/I18nProvider';

/** The caption on a page photo, linking to the photo credits. A client part so PageHero works in server and client pages alike. */
export default function PhotoCreditLink({ caption }: { caption: string }) {
  const { t } = useT();
  return <Link href="/species/photo-credits" className="absolute bottom-3 end-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-800 hover:text-[#174e47]" title={t('maps.photo_credits')}>{caption}</Link>;
}
