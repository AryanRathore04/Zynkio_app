/**
 * City and service configuration for location-based SEO pages.
 *
 * Adding a new city:  push an entry to SUPPORTED_CITIES.
 * Adding a new service: push an entry to SERVICE_TYPES.
 *
 * Next.js will generate static pages for all city × service combinations
 * at build time via generateStaticParams, ensuring fast TTFB and full
 * crawlability by Google.
 */

export interface CityConfig {
  /** URL-safe slug, lowercase, hyphen-separated */
  slug: string;
  /** Display name — used in headings and metadata */
  name: string;
  /** State name */
  state: string;
  /** One-line description for SEO and page intro */
  description: string;
  /** Notable neighbourhoods / areas for content enrichment */
  areas: string[];
  /** Population bracket — helps content writers gauge the market */
  tier: "metro" | "tier1" | "tier2";
}

export interface ServiceConfig {
  /** URL-safe slug used in route param */
  slug: string;
  /** Display label */
  label: string;
  /** Plural label for headings and lists */
  labelPlural: string;
  /** Short introductory sentence about the service category */
  intro: string;
  /** Schema.org type closest to this service */
  schemaType: "BeautySalon" | "DaySpa" | "LocalBusiness" | "HealthAndBeautyBusiness";
  /** Related blog post slug (for internal linking) */
  relatedBlogSlug?: string;
}

// ─── Supported cities ─────────────────────────────────────────────────────────

export const SUPPORTED_CITIES: CityConfig[] = [
  {
    slug: "indore",
    name: "Indore",
    state: "Madhya Pradesh",
    description:
      "Indore is Madhya Pradesh's commercial capital and fastest-growing beauty & wellness hub, with hundreds of verified salons, spas, bridal artists, and home beauty professionals.",
    areas: [
      "Vijay Nagar",
      "Palasia",
      "AB Road",
      "New Palasia",
      "Scheme 78",
      "Bhawarkua",
      "Nipania",
      "Aerodrome Road",
    ],
    tier: "tier1",
  },
  {
    slug: "bhopal",
    name: "Bhopal",
    state: "Madhya Pradesh",
    description:
      "Bhopal's beauty industry is growing rapidly, with a strong base of premium salons, spa retreats, and trained beauty professionals across the city.",
    areas: ["MP Nagar", "Arera Colony", "Hoshangabad Road", "E-7", "Kolar Road"],
    tier: "tier1",
  },
  {
    slug: "ujjain",
    name: "Ujjain",
    state: "Madhya Pradesh",
    description:
      "Ujjain's beauty scene blends traditional wellness practices with modern salon and spa services, serving a growing base of conscious consumers.",
    areas: ["Freeganj", "Mahakaleshwar Road", "Dewas Road", "Nankakheda"],
    tier: "tier2",
  },
  {
    slug: "mumbai",
    name: "Mumbai",
    state: "Maharashtra",
    description:
      "Mumbai is India's beauty capital — with world-class salons, luxury spa destinations, and India's finest bridal makeup artists all available on Zynkio.",
    areas: ["Bandra", "Andheri", "Juhu", "Borivali", "Thane", "Lower Parel"],
    tier: "metro",
  },
  {
    slug: "delhi",
    name: "Delhi",
    state: "Delhi",
    description:
      "Delhi's vibrant beauty market offers every service from high-end bridal studios to neighbourhood salons — all bookable on Zynkio.",
    areas: ["Connaught Place", "South Extension", "Lajpat Nagar", "Dwarka", "Rohini"],
    tier: "metro",
  },
];

// ─── Supported service types ──────────────────────────────────────────────────

export const SERVICE_TYPES: ServiceConfig[] = [
  {
    slug: "salons",
    label: "Salon",
    labelPlural: "Salons",
    intro:
      "Book trusted hair salons, beauty parlours, and grooming studios. Compare prices, read reviews, and find the best professional for haircuts, colour, styling, and more.",
    schemaType: "BeautySalon",
    relatedBlogSlug: "how-to-choose-trusted-salon-indore",
  },
  {
    slug: "spa",
    label: "Spa",
    labelPlural: "Spas",
    intro:
      "Discover premium spas offering Swedish massage, deep tissue therapy, Ayurvedic treatments, body wraps, and couple packages. Verified professionals, transparent pricing.",
    schemaType: "DaySpa",
    relatedBlogSlug: "best-spas-indore-relaxation",
  },
  {
    slug: "bridal",
    label: "Bridal Makeup",
    labelPlural: "Bridal Makeup Artists",
    intro:
      "Find expert bridal makeup artists for your wedding day. HD bridal, airbrush, traditional, and contemporary looks — all verified, with real portfolio galleries.",
    schemaType: "LocalBusiness",
    relatedBlogSlug: "top-bridal-makeup-artists-indore",
  },
  {
    slug: "home",
    label: "Home Beauty Service",
    labelPlural: "Home Beauty Services",
    intro:
      "Book certified beauty professionals who come to your home — waxing, facials, threading, manicure, pedicure, hairstyling, and more at your doorstep.",
    schemaType: "HealthAndBeautyBusiness",
    relatedBlogSlug: "benefits-home-salon-services-indore",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function getCityConfig(slug: string): CityConfig | undefined {
  return SUPPORTED_CITIES.find((c) => c.slug === slug.toLowerCase());
}

export function getServiceConfig(slug: string): ServiceConfig | undefined {
  return SERVICE_TYPES.find((s) => s.slug === slug.toLowerCase());
}

/** Generate all city × service param combos for generateStaticParams */
export function getAllCityServiceParams(): { city: string; service: string }[] {
  return SUPPORTED_CITIES.flatMap((city) =>
    SERVICE_TYPES.map((service) => ({ city: city.slug, service: service.slug }))
  );
}

/**
 * Returns the canonical internal URL for a city-service page.
 * @example getCityServicePath("indore", "salons") → "/city-services/indore/salons"
 */
export function getCityServicePath(city: string, service: string): string {
  return `/city-services/${city.toLowerCase()}/${service.toLowerCase()}`;
}

/**
 * Returns the SEO-friendly public URL for a city-service combo.
 * These URLs are rewritten to the internal path via next.config.ts.
 * @example getSeoCityServiceUrl("indore", "salons") → "/salons-in-indore"
 */
export function getSeoCityServiceUrl(city: string, service: string): string {
  const serviceSlug = service === "home" ? "home-beauty-services" : service + "-services";
  return `/${serviceSlug}-${city.toLowerCase()}` as string;
}

/** City FAQ items — shared across all service types for that city. */
export function getCityFAQs(
  city: CityConfig,
  service: ServiceConfig
): Array<{ question: string; answer: string }> {
  return [
    {
      question: `How do I book ${service.labelPlural} in ${city.name}?`,
      answer: `Visit Zynkio, select ${city.name} as your location, browse the ${service.label} category, choose a verified professional, and book your preferred date and time slot directly — no phone call required.`,
    },
    {
      question: `Are ${service.labelPlural.toLowerCase()} on Zynkio verified in ${city.name}?`,
      answer: `Yes. All ${service.labelPlural.toLowerCase()} listed on Zynkio in ${city.name} go through a verification process that checks their credentials, service portfolio, and customer reviews. Only genuine, qualified professionals are listed.`,
    },
    {
      question: `What is the average price for ${service.label.toLowerCase()} in ${city.name}?`,
      answer: `${service.label} pricing in ${city.name} varies by professional, service type, and location. You can compare prices across all verified listings on Zynkio before booking — complete transparency, no hidden charges.`,
    },
    {
      question: `Do ${service.labelPlural.toLowerCase()} in ${city.name} offer home visit services?`,
      answer: `Many ${service.labelPlural.toLowerCase()} on Zynkio in ${city.name} offer at-home services. Filter listings by 'Home Service' to see professionals who come to your location.`,
    },
    {
      question: `Can I read reviews before booking ${service.labelPlural.toLowerCase()} in ${city.name}?`,
      answer: `Absolutely. Every ${service.label.toLowerCase()} profile on Zynkio shows verified reviews from confirmed bookings in ${city.name}. All ratings are genuine — unverified or anonymous reviews are not accepted on the platform.`,
    },
  ];
}
