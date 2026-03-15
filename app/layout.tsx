import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import ClientInit from "@/components/ClientInit";
import { GlobalFeedbackListener } from "@/components/feedback/GlobalFeedbackListener";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/react";
import { Inter, Poppins, Manrope } from "next/font/google";
import { BRAND } from "@/lib/brand";

// Optimize font loading with next/font
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  preload: true,
  fallback: ["system-ui", "arial"],
});

const poppins = Poppins({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-poppins",
  weight: ["400", "500", "600", "700"],
  preload: true,
  fallback: ["system-ui", "arial"],
});

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
  preload: true,
  fallback: ["system-ui", "sans-serif"],
});

/** — inherited by all pages.
 *
 * Key decisions:
 *  - metadataBase resolves relative OG/Twitter image URLs automatically.
 *  - title.template applies "%s | Zynkio" to all child page titles.
 *    Pages that need a fully-custom title use `title: { absolute: "..." }`.
 *  - robots follows Google best practices for a public marketplace.
 *  - charset & viewport are injected by Next.js automatically.
 */
export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),

  title: {
    default: `${BRAND.name} | Beauty, Salon & Home Services Platform`,
    template: `%s | ${BRAND.name}`,
  },

  description:
    "Book verified salons, spas, bridal artists & home beauty services near you with Zynkio. Discover trusted beauty and wellness professionals in your city instantly.",

  keywords: [
    "salon booking india",
    "beauty services near me",
    "spa booking",
    "bridal makeup artist",
    "home beauty services",
    "salon near me",
    BRAND.name.toLowerCase(),
    "beauty marketplace india",
    "wellness booking",
  ],

  authors: [{ name: BRAND.name, url: BRAND.url }],

  creator: BRAND.name,

  publisher: BRAND.name,

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  openGraph: {
    type: "website",
    locale: "en_IN",
    url: BRAND.url,
    siteName: BRAND.name,
    title: `${BRAND.name} | Beauty, Salon & Home Services Platform`,
    description:
      "Book verified salons, spas, bridal artists & home beauty services near you with Zynkio.",
    images: [
      {
        url: "/og-image.jpg", // resolved via metadataBase → https://zynkio.com/og-image.jpg
        width: 1200,
        height: 630,
        alt: `${BRAND.name} – India's Hyperlocal Beauty & Wellness Booking Platform`,
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    site: "@zynkio",
    creator: "@zynkio",
    title: `${BRAND.name} | Beauty, Salon & Home Services Platform`,
    description:
      "Book verified salons, spas, bridal artists & home beauty services near you with Zynkio.",
    images: ["/og-image.jpg"],
  },

  verification: {
    // Add your Google Search Console verification token here:
    // google: "your-verification-token",
    // yandex: "your-yandex-token",
  },

  category: "beauty",
};

/**
 * Viewport — exported separately per Next.js 14+ requirement.
 * Ensures correct mobile scaling and disables user-zoom for map components.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FCFAED" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${poppins.variable} ${manrope.variable}`}>
      <head>
        {/* PWA Manifest */}
        <link rel="manifest" href="/manifest.json" />

        {/* Favicon */}
        <link rel="icon" href="/logo/zinkyo-logo.ico" sizes="any" />
        <link rel="icon" href="/logo/zinkyo-logo.jpeg" type="image/jpeg" />

        {/* Apple Web App Meta Tags */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Zynkio" />
        <link rel="apple-touch-icon" href="/logo/zinkyo-logo.jpeg" />

        {/* Mobile App Meta Tags */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="Zynkio" />
        <meta name="format-detection" content="telephone=no" />

        {/* Preconnect to external domains for faster loading */}
        <link rel="preconnect" href="https://images.unsplash.com" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        {/* Preconnect to Razorpay for faster payment initialization */}
        <link rel="preconnect" href="https://checkout.razorpay.com" />
        <link rel="dns-prefetch" href="https://api.razorpay.com" />
        {/* Preconnect to Vercel analytics */}
        <link rel="preconnect" href="https://vitals.vercel-insights.com" />
      </head>
      <body className={`${inter.className} antialiased`}>
        <ErrorBoundary>
          <ClientInit />
          <Providers>
            <GlobalFeedbackListener />
            {children}
            <SpeedInsights />
            <Analytics />
          </Providers>
        </ErrorBoundary>
      </body>
    </html>
  );
}
