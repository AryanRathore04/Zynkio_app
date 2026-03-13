/**
 * SEO Metadata Utilities
 *
 * Centralised helper that generates Next.js `Metadata` objects for every
 * page type.  Import `generateMetadata` and call it inside each page's
 * exported `metadata` (or `generateMetadata`) to keep titles,
 * descriptions, canonical URLs, and OpenGraph data consistent.
 */

import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

const BASE_URL = BRAND.url; // "https://zynkio.com"

export interface SEOConfig {
  /** Full page title — keep under 60 characters */
  title: string;
  /** Meta description — aim for 150-160 characters */
  description: string;
  /**
   * Canonical path relative to the base URL, e.g. "/blog/my-post".
   * Defaults to the base URL root when omitted.
   */
  path?: string;
  /** Absolute URL to the OG image (1200×630 recommended). */
  image?: string;
  /** Additional keyword hints for the `keywords` meta tag */
  keywords?: string[];
  /** Set true to prevent indexing (admin, staging, user-specific pages) */
  noIndex?: boolean;
  /** Defaults to "website" — set "article" for blog posts */
  type?: "website" | "article";
  /** ISO date used for Article published_time */
  publishedAt?: Date;
  /** ISO date used for Article modified_time */
  modifiedAt?: Date;
}

/**
 * Turn an {@link SEOConfig} into a fully-populated Next.js {@link Metadata}
 * object that includes canonical URL, robots directives, OpenGraph, and
 * Twitter Card tags.
 */
export function generateSEOMetadata(config: SEOConfig): Metadata {
  const canonical = config.path
    ? `${BASE_URL}${config.path.startsWith("/") ? config.path : `/${config.path}`}`
    : BASE_URL;

  const ogImage = config.image || `${BASE_URL}/og-image.jpg`;

  const robotsDirective = config.noIndex
    ? { index: false, follow: false }
    : {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-video-preview": -1 as const,
          "max-image-preview": "large" as const,
          "max-snippet": -1 as const,
        },
      };

  return {
    title: config.title,
    description: config.description,
    keywords: config.keywords,
    alternates: {
      canonical,
    },
    robots: robotsDirective,
    openGraph: {
      title: config.title,
      description: config.description,
      url: canonical,
      type: config.type === "article" ? "article" : "website",
      locale: "en_IN",
      siteName: BRAND.name,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: config.title,
        },
      ],
      ...(config.type === "article" && {
        publishedTime: config.publishedAt?.toISOString(),
        modifiedTime: (config.modifiedAt ?? config.publishedAt)?.toISOString(),
      }),
    },
    twitter: {
      card: "summary_large_image",
      title: config.title,
      description: config.description,
      images: [ogImage],
    },
  };
}

// ─── Pre-built metadata for common pages ────────────────────────────────────

/** Homepage metadata — used by app/page.tsx */
export const homepageMetadata: Metadata = generateSEOMetadata({
  title: "Zynkio | Beauty, Salon & Home Services Platform",
  description:
    "Book verified salons, spas, bridal artists & home beauty services near you with Zynkio. Discover trusted professionals in your city instantly.",
  path: "/",
  keywords: [
    "salon booking india",
    "beauty services near me",
    "spa booking indore",
    "bridal makeup artist india",
    "home beauty services",
    "salon near me",
    "zynkio",
    "beauty marketplace india",
    "wellness booking platform",
  ],
});

/**
 * Build metadata for a city + service landing page.
 * @example buildCityServiceMetadata("Indore", "salons")
 */
export function buildCityServiceMetadata(
  city: string,
  serviceLabel: string,
  servicePath: string
): Metadata {
  const title = `Best ${serviceLabel} in ${city} | Zynkio`;
  const description = `Discover and book the best ${serviceLabel.toLowerCase()} in ${city} with Zynkio. Compare prices, read reviews, and book verified professionals instantly.`;

  return generateSEOMetadata({
    title,
    description,
    path: `/city-services/${city.toLowerCase()}/${servicePath}`,
    keywords: [
      `${serviceLabel.toLowerCase()} in ${city.toLowerCase()}`,
      `${city.toLowerCase()} ${serviceLabel.toLowerCase()}`,
      `best ${serviceLabel.toLowerCase()} ${city.toLowerCase()}`,
      `book ${serviceLabel.toLowerCase()} ${city.toLowerCase()}`,
      "zynkio",
    ],
  });
}

/**
 * Build metadata for a blog article.
 */
export function buildBlogPostMetadata(options: {
  title: string;
  description: string;
  slug: string;
  publishedAt: Date;
  modifiedAt?: Date;
  image?: string;
  keywords?: string[];
}): Metadata {
  return generateSEOMetadata({
    title: `${options.title} | ${BRAND.name} Blog`,
    description: options.description,
    path: `/blog/${options.slug}`,
    image: options.image,
    type: "article",
    publishedAt: options.publishedAt,
    modifiedAt: options.modifiedAt,
    keywords: options.keywords,
  });
}
