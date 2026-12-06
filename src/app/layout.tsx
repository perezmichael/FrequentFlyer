import type { Metadata, Viewport } from "next";
import { EB_Garamond, Space_Grotesk, Space_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import NavbarWrapper from "@/components/NavbarWrapper";
import FooterWrapper from "@/components/FooterWrapper";
import PostHogProvider from "@/components/PostHogProvider";
import { Analytics } from "@vercel/analytics/next";
import { BotIdClient } from "botid/client";
import { SITE_URL, SITE_NAME, SITE_TAGLINE, IS_INDEXABLE } from "@/lib/site";

// Server Actions POST back to the page they're called from, so /create covers
// both submitEvent and generateVibeStylePublic — the two public, unauthenticated
// mutations behind the create flow (DB writes, flyer uploads, a Gemini call).
const botIdProtectedRoutes = [
  { path: "/create", method: "POST" },
];

const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  variable: "--font-eb-garamond",
  weight: ["400", "500", "600", "700", "800"]
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  weight: ["300", "400", "500", "600", "700"]
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  variable: "--font-space-mono",
  weight: ["400", "700"]
});

export const metadata: Metadata = {
  // metadataBase makes every relative OG/canonical URL resolve absolutely.
  // Without it, share previews silently ship relative image paths that no
  // scraper can fetch.
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    // Page titles read "Silver Lake Nights · Frequent Flyer".
    template: `%s · ${SITE_NAME}`,
  },
  description:
    "A curated map of what's happening in Los Angeles this week — shows, DJ nights, readings and the recurring nights worth becoming a regular at.",
  applicationName: SITE_NAME,
  keywords: [
    'things to do in Los Angeles',
    'LA events this week',
    'weekly events Los Angeles',
    'recurring nights LA',
    'live music Los Angeles',
  ],
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    url: SITE_URL,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description:
      "A curated map of what's happening in Los Angeles this week, plus the recurring nights worth becoming a regular at.",
  },
  twitter: { card: 'summary_large_image' },
  robots: IS_INDEXABLE
    ? { index: true, follow: true }
    : { index: false, follow: false },
};

/**
 * 73% of visitors are on a phone and 56% are on iOS, so the notch and the home
 * indicator are the common case, not an edge case.
 *
 * Next ships a sensible default viewport tag but it does NOT include
 * viewport-fit=cover, so the page was being letterboxed between the safe areas:
 * the full-bleed map stopped short of the screen edge and env(safe-area-inset-*)
 * resolved to 0 everywhere, which made it impossible to opt individual elements
 * out. Turning cover on lets the page paint edge to edge; anything that must
 * stay clear of the hardware now asks for the inset explicitly.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Cream is the entire identity. Without this the browser chrome renders at
  // its own default and the top of an iPhone doesn't match the page.
  themeColor: '#FFFAEB',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <BotIdClient protect={botIdProtectedRoutes} />
      </head>
      <body className={`${ebGaramond.variable} ${spaceGrotesk.variable} ${spaceMono.variable} font-sans`}>
        <PostHogProvider>
          <Suspense fallback={<div style={{ height: '60px' }} />}>
            <NavbarWrapper />
          </Suspense>
          <main>{children}</main>
          <Suspense fallback={null}>
            <FooterWrapper />
          </Suspense>
        </PostHogProvider>
        {/* Page views and referrers, so a post's effect is measurable.
            Cookieless, so no consent banner is required.
            Kept alongside PostHog rather than replaced by it: this is the
            number the Vercel dashboard reports, and switching tools mid-stream
            would break the only continuous traffic history the project has. */}
        <Analytics />
      </body>
    </html>
  );
}