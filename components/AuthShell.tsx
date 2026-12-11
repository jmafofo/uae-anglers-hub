'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useT } from '@/components/I18nProvider';

/** Sign-in pages: the form beside a real photograph. Title and intro arrive already translated. */
export default function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  const { t, dir } = useT();
  return (
    <div dir={dir} className="grid min-h-screen bg-white pt-14 lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label={t('auth.home_link')}><Image src="/logo-icon.png" width={34} height={34} alt="" className="rounded-lg bg-[#173744] p-1" /><span dir="ltr" className="text-lg font-semibold tracking-tight text-[#173744]">UAE<span className="font-normal">Angler</span></span></Link>
          <h1 className="mt-8 font-serif text-4xl tracking-tight text-[#15313f]">{title}</h1>
          <p className="mb-8 mt-3 text-slate-600">{intro}</p>
          {children}
        </div>
      </div>
      <div className="relative hidden bg-slate-200 lg:block">
        <Image src="/spot-photos/hameem-beach.jpg" alt={t('auth.photo_alt')} fill priority sizes="50vw" className="object-cover" />
      </div>
    </div>
  );
}
