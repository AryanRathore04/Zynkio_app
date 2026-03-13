/**
 * JSON-LD Structured Data Schema Builders
 *
 * Each exported function returns a plain object that can be serialised into a
 * `<script type="application/ld+json">` tag via the {@link JsonLd} component.
 *
 * Schemas implemented:
 *  - Organization (homepage)
 *  - WebSite with SearchAction (homepage sitelinks search box)
 *  - LocalBusiness / BeautySalon / DaySpa (vendor pages)
 *  - BreadcrumbList (any page with navigation trail)
 *  - FAQPage (FAQ sections)
 *  - Article (blog posts)
 *  - ItemList (city service landing pages)
 */

import { BRAND } from "@/lib/brand";

const BASE_URL = BRAND.url; // "https://zynkio.com"

// ─── Organization ────────────────────────────────────────────────────────────

/** Top-level Organisation schema — meant for the homepage. */
export function getOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${BASE_URL}/#organization`,
    name: BRAND.name,
    url: BASE_URL,
    logo: {
      "@type": "ImageObject",
      url: `${BASE_URL}/logo.png`,
      width: 180,
      height: 48,
    },
    description:
      "India's hyperlocal beauty & wellness booking platform connecting customers with verified salons, spas, bridal artists, and home service professionals.",
    foundingLocation: {
      "@type": "Place",
      addressLocality: "Indore",
      addressRegion: "Madhya Pradesh",
      addressCountry: "IN",
    },
    contactPoint: {
      "@type": "ContactPoint",
      email: BRAND.supportEmail,
      contactType: "customer service",
      areaServed: "IN",
      availableLanguage: ["English", "Hindi"],
    },
    sameAs: [
      "https://instagram.com/zynkio",
      "https://twitter.com/zynkio",
      "https://linkedin.com/company/zynkio",
      "https://facebook.com/zynkio",
    ],
  };
}

// ─── WebSite + SearchAction ───────────────────────────────────────────────────

/**
 * WebSite schema with a SearchAction — powers Google Sitelinks Search Box.
 * Place on the homepage only.
 */
export function getWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${BASE_URL}/#website`,
    name: BRAND.name,
    url: BASE_URL,
    description:
      "India's hyperlocal beauty & wellness booking platform",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${BASE_URL}/salons?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

// ─── LocalBusiness ───────────────────────────────────────────────────────────

export interface LocalBusinessSchemaData {
  name: string;
  description?: string;
  url: string;
  image?: string;
  telephone?: string;
  email?: string;
  priceRange?: string;
  rating?: number;
  reviewCount?: number;
  address?: {
    street?: string;
    area?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  geo?: {
    latitude: number;
    longitude: number;
  };
  services?: string[];
  businessType?: string;
  openingHours?: string[];
}

/**
 * LocalBusiness / BeautySalon / DaySpa schema — used on individual vendor
 * profile pages.
 */
export function getLocalBusinessSchema(data: LocalBusinessSchemaData) {
  // Pick the most specific schema type
  const schemaType =
    data.businessType?.toLowerCase().includes("spa")
      ? "DaySpa"
      : data.businessType?.toLowerCase().includes("bridal") ||
          data.businessType?.toLowerCase().includes("makeup")
        ? "LocalBusiness"
        : "BeautySalon";

  return {
    "@context": "https://schema.org",
    "@type": schemaType,
    name: data.name,
    description: data.description,
    url: data.url,
    image: data.image,
    telephone: data.telephone,
    email: data.email,
    priceRange: data.priceRange || "₹₹",
    ...(data.openingHours && { openingHours: data.openingHours }),
    ...(data.rating && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: data.rating.toFixed(1),
        reviewCount: data.reviewCount ?? 1,
        bestRating: "5",
        worstRating: "1",
      },
    }),
    ...(data.address && {
      address: {
        "@type": "PostalAddress",
        streetAddress: [data.address.street, data.address.area]
          .filter(Boolean)
          .join(", "),
        addressLocality: data.address.city,
        addressRegion: data.address.state,
        postalCode: data.address.zipCode,
        addressCountry: data.address.country ?? "IN",
      },
    }),
    ...(data.geo && {
      geo: {
        "@type": "GeoCoordinates",
        latitude: data.geo.latitude,
        longitude: data.geo.longitude,
      },
    }),
    ...(data.services && data.services.length > 0 && {
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Beauty & Wellness Services",
        itemListElement: data.services.map((service) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: service,
          },
        })),
      },
    }),
  };
}

// ─── BreadcrumbList ───────────────────────────────────────────────────────────

export interface BreadcrumbItem {
  name: string;
  /** Absolute URL */
  url: string;
}

/** Breadcrumb schema — improves snippet display in Google SERPs. */
export function getBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

// ─── FAQPage ─────────────────────────────────────────────────────────────────

export interface FAQItem {
  question: string;
  answer: string;
}

/** FAQ schema — renders a rich FAQ accordion in search results. */
export function getFAQSchema(items: FAQItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

// ─── Article ─────────────────────────────────────────────────────────────────

export interface ArticleSchemaData {
  headline: string;
  description: string;
  url: string;
  imageUrl?: string;
  publishedAt: Date;
  modifiedAt?: Date;
  authorName?: string;
  keywords?: string[];
}

/** Article / BlogPosting schema — used on blog post pages. */
export function getArticleSchema(data: ArticleSchemaData) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: data.headline,
    description: data.description,
    url: data.url,
    image: data.imageUrl ?? `${BASE_URL}/og-image.jpg`,
    datePublished: data.publishedAt.toISOString(),
    dateModified: (data.modifiedAt ?? data.publishedAt).toISOString(),
    author: {
      "@type": "Organization",
      name: data.authorName ?? BRAND.name,
      url: BASE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: BRAND.name,
      logo: {
        "@type": "ImageObject",
        url: `${BASE_URL}/logo.png`,
      },
    },
    keywords: data.keywords?.join(", "),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": data.url,
    },
  };
}

// ─── ItemList (City service pages) ───────────────────────────────────────────

export interface ItemListEntry {
  name: string;
  url: string;
  description?: string;
  image?: string;
}

/** ItemList schema — used on city/service landing pages to list vendors. */
export function getItemListSchema(
  listName: string,
  items: ItemListEntry[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: listName,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: item.url,
      description: item.description,
      image: item.image,
    })),
  };
}
