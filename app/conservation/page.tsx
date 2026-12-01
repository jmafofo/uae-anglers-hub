import type { Metadata } from 'next';
import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { MapPin, CheckCircle, BookOpen } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Conservation: Fish UAE Waters Responsibly',
  description:
    'How to fish UAE waters responsibly: licences, protected species, marine reserves and careful release.',
  alternates: {
    canonical: 'https://uaeangler.com/conservation',
  },
};

export default function ConservationPage() {
  return (
    <div className="min-h-screen">
      <PageHero eyebrow="Conservation" title="Fish UAE waters responsibly" intro="Know the rules, protect the fish and leave the sea as you found it." photo={{ src: '/strips/khor-kalba.jpg', alt: 'Mangroves at Khor Kalba', caption: 'Khor Kalba, Sharjah' }} />

      <div className="max-w-4xl mx-auto px-4 pt-14 pb-16 space-y-14">
        <section>
          <h2 className="mb-4 font-serif text-3xl text-[#15313f]">The rules</h2>
          <p className="text-slate-700">
            You need a licence, minimum sizes apply, and turtles, sea mammals and coral are protected.
            Abu Dhabi and Dubai have further rules of their own.
          </p>
          <Link href="/regulations" className="coastal-button mt-5">Read the fishing rules</Link>
        </section>

        {/* Marine Protected Areas */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-teal-800" />
            </div>
            <h2 className="text-2xl font-bold text-[#15313f]">Marine Protected Areas (MPAs)</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                name: 'Marawah Biosphere Reserve',
                emirate: 'Abu Dhabi',
                desc: 'UNESCO Biosphere Reserve. Critical habitat for Dugong, sea turtles, and seagrass beds.',
              },
              {
                name: 'Sir Bani Yas Island',
                emirate: 'Abu Dhabi',
                desc: 'Marine reserve surrounding the island. Rich coral and mangrove ecosystems.',
              },
              {
                name: 'Bu Tinnah Shoals',
                emirate: 'Abu Dhabi',
                desc: 'Remote coral shoals with exceptional biodiversity. One of the healthiest reef systems in the southern Arabian Gulf.',
              },
              {
                name: 'Khor Kalba Mangrove Reserve',
                emirate: 'Sharjah',
                desc: 'Mangroves. Important nursery habitat for many fish species.',
              },
              {
                name: 'Dibba Marine Reserve',
                emirate: 'Fujairah',
                desc: 'Located on the Gulf of Oman side. Rich Omani Sea marine life including whale sharks, turtles and coral.',
              },
              {
                name: 'Al Zorah Nature Reserve',
                emirate: 'Ajman',
                desc: 'Protected mangrove and lagoon ecosystem near Ajman. Flamingo habitat.',
              },
            ].map(({ name, emirate, desc }) => (
              <div key={name} className="p-5 rounded-xl bg-white border border-slate-200">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-teal-800" />
                  <span className="text-xs text-teal-800">{emirate}</span>
                </div>
                <h3 className="font-semibold text-[#15313f] text-sm mb-2">{name}</h3>
                <p className="text-slate-600 text-xs leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-slate-700">Fishing can be restricted in and around reserves. Ask the local authority before you go.</p>
        </section>

        {/* Responsible Fishing Tips */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-teal-800" />
            </div>
            <h2 className="text-2xl font-bold text-[#15313f]">Responsible Fishing Best Practices</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                title: 'Catch & Release Technique',
                tips: ['Keep fish in the water as much as possible', 'Use wet hands or a wet cloth to handle fish', 'Remove hooks quickly with pliers', 'Support the fish upright until it swims away strongly'],
              },
              {
                title: 'Hook Selection',
                tips: ['Use circle hooks — they reduce deep hooking', 'Consider barbless hooks for easier, safer release', 'Avoid treble hooks when targeting species you plan to release', 'Match hook size to target species to reduce bycatch'],
              },
              {
                title: 'Fight Time Matters',
                tips: ['Land fish quickly to reduce exhaustion stress', 'Use appropriately rated tackle for your target', 'A prolonged fight exhausts fish and increases post-release mortality', 'Keep the fish moving forward after release to ventilate gills'],
              },
              {
                title: 'Leave No Trace',
                tips: ['Pack out all fishing line and tackle', 'Monofilament takes 600 years to degrade', 'Discard old bait responsibly away from water', 'Never release non-native bait species into UAE waters'],
              },
            ].map(({ title, tips }) => (
              <div key={title} className="p-5 rounded-xl bg-white border border-slate-200">
                <h3 className="font-semibold text-[#15313f] mb-3">{title}</h3>
                <ul className="space-y-1.5">
                  {tips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="text-teal-800 mt-0.5">·</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-4 font-serif text-3xl text-[#15313f]">Report illegal fishing</h2>
          <p className="text-slate-700">
            If you see explosives, poison or illegal nets in use, tell the authority for that emirate, or the{' '}
            <a href="https://www.moccae.gov.ae" className="text-teal-800 underline">Ministry of Climate Change and Environment</a>.
          </p>
        </section>

        {/* CTA */}
        <section className="text-center py-8 border-t border-slate-200">
          <h2 className="text-2xl font-bold text-[#15313f] mb-3">Fish Smarter. Fish Sustainably.</h2>
          <p className="text-slate-600 mb-6">
            Join the UAEAngler community and contribute your catch data to marine conservation.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/species"
              className="inline-flex items-center gap-2 border border-slate-300 hover:border-teal-700 text-[#15313f] px-6 py-3 rounded-lg font-semibold transition-colors text-sm"
            >
              <BookOpen className="w-4 h-4" />
              View Species Guide
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 bg-[#23675e] hover:bg-[#174e47] text-white px-6 py-3 rounded-lg font-semibold transition-colors text-sm"
            >
              Join the Community
            </Link>
          </div>
        </section>

      </div>
    </div>
  );
}
