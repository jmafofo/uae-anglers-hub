import type { Metadata, Viewport } from 'next';
import { Inter, Newsreader } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import AIChatButton from '@/components/AIChatButton';
import PwaRegister from '@/components/PwaRegister';
import OnlineHeartbeat from '@/components/OnlineHeartbeat';
import Clarity, { MainContent } from '@/components/Clarity';
import { I18nProvider } from '@/components/I18nProvider';
import { getLocale } from '@/lib/i18n/server';
import { loadMessages, english } from '@/lib/i18n/messages';
import { translate } from '@/lib/i18n/config';
import { SITE_NAME, SITE_URL, SITE_DESCRIPTION, SOCIAL_IMAGE, SOCIAL_TITLE, SOCIAL_DESCRIPTION } from '@/lib/seo';

const inter = Inter({ subsets: ['latin'], display: 'swap' });
const display = Newsreader({ subsets: ['latin'], display: 'swap', variable: '--font-display', style: ['normal', 'italic'] });

const GOOGLE_ADS_CLIENT = process.env.NEXT_PUBLIC_GOOGLE_ADS_CLIENT;

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f5f8f7',
};

export const metadata: Metadata = {
  title: {
    default: 'UAEAngler — Fishing Spots, Tackle & Charters in the UAE',
    template: '%s | UAEAngler',
  },
  description:
    SITE_DESCRIPTION,
  keywords: [
    'fishing UAE',
    'UAE fishing spots',
    'shore fishing Dubai',
    'Abu Dhabi fishing',
    'fishing community UAE',
    'UAE angler',
    'fishing locations UAE',
    'Dubai fishing spots',
    'RAK fishing',
    'Fujairah fishing',
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  openGraph: {
    type: 'website',
    locale: 'en_AE',
    siteName: SITE_NAME,
    title: SOCIAL_TITLE,
    description: SOCIAL_DESCRIPTION,
    images: [
      {
        url: SOCIAL_IMAGE,
        type: 'image/jpeg',
        width: 1200,
        height: 630,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SOCIAL_TITLE,
    description: SOCIAL_DESCRIPTION,
    images: [SOCIAL_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  // Individual pages own their canonical: do not canonicalise every page to the homepage.
  metadataBase: new URL(SITE_URL),
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined,
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The chosen language. Translated parts (menu, footer, translated pages) set their own
  // direction, so pages not translated yet stay as normal left-to-right English.
  const locale = await getLocale();
  const messages = await loadMessages(locale);
  return (
    <html lang={locale} dir="ltr">
      <head>
        {GOOGLE_ADS_CLIENT && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${GOOGLE_ADS_CLIENT}`}
            crossOrigin="anonymous"
          />
        )}
      </head>
      <body className={`${inter.className} ${display.variable} bg-[#f5f8f7] text-[#15313f] antialiased`}>
        <I18nProvider locale={locale} messages={messages}>
        <a href="#main-content" className="skip-link">{translate(messages, english, 'nav.skip')}</a>
        <Navbar />
        <MainContent>{children}</MainContent>
        <Footer />
        <AIChatButton />
        <PwaRegister />
        <OnlineHeartbeat />
        <Clarity />
        </I18nProvider>
      </body>
    </html>
  );
}
