import { publicMetadata } from '@/lib/seo';
import SubmitVideo from './SubmitVideo';
export const metadata = publicMetadata('/videos/submit', 'Get Your Fishing Video Featured', 'Share your YouTube fishing video or channel with UAE anglers. Being featured is free.');
export default function SubmitVideoPage() {
  return <main className="min-h-screen bg-[#f5f8f7] px-5 pb-20 pt-24 text-slate-900"><div className="mx-auto max-w-xl py-6">
    <p className="coastal-eyebrow">For fishing creators</p><h1 className="mt-3 font-serif text-4xl tracking-tight">Get your video featured on UAEAngler</h1>
    <p className="mt-4 text-slate-700">Send us a YouTube fishing video or your channel. Being featured is free. We review every submission, then viewers vote for the video of the month.</p>
    <SubmitVideo />
  </div></main>;
}
