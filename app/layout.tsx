import type { Metadata, Viewport } from 'next';
import { DM_Sans, Fraunces, Inter, Young_Serif } from 'next/font/google';
import { Suspense } from 'react';
import { preconnect } from 'react-dom';
import { RegisterSW } from '@/components/pwa/RegisterSW';
import { Telemetry } from '@/components/pwa/Telemetry';
import { APP_NAME, APP_TAGLINE } from '@/lib/config';
import { themeBootScript } from '@/lib/domain/moods';
import './globals.css';

// Self-hosted at build time by next/font: no runtime request to Google, no layout shift.
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
  axes: ['opsz', 'SOFT'],
});
// The mood fonts (app/globals.css html[data-mood]). Not preloaded: they download only when a
// mood is on, so the default look costs nothing extra on slow data.
const youngSerif = Young_Serif({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-youngserif',
  display: 'swap',
  preload: false,
});
const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dmsans',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: APP_TAGLINE,
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  // Google Search Console ownership tag (for Google sign-in brand verification), set in Vercel.
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#fffbf5',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  // Open connections early to the origins every signed-in page uses: the database and photo
  // storage, map tiles, and Google profile pictures. Saves a DNS + TLS round trip on mobile.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) preconnect(supabaseUrl, { crossOrigin: 'anonymous' });
  preconnect('https://tiles.openfreemap.org', { crossOrigin: 'anonymous' });
  preconnect('https://lh3.googleusercontent.com');
  return (
    <html
      lang="en"
      className={`${inter.variable} ${fraunces.variable} ${youngSerif.variable} ${dmSans.variable}`}
      // The boot script below sets data-mood / data-size before hydration.
      suppressHydrationWarning
    >
      <head>
        {/* Paint in the user's saved mood from the first frame (no flash of the default look). */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
      </head>
      <body className="bg-bg text-ink min-h-dvh antialiased">
        {children}
        <RegisterSW />
        <Suspense fallback={null}>
          <Telemetry />
        </Suspense>
      </body>
    </html>
  );
}
