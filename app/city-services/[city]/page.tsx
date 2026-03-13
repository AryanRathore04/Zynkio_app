import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { getBreadcrumbSchema, getFAQSchema } from "@/lib/seo/schemas";
import { generateSEOMetadata } from "@/lib/seo/metadata";
import {
  getCityConfig,
  SUPPORTED_CITIES,
  SERVICE_TYPES,
} from "@/lib/seo/cityConfig";
import { getBlogPostsByCity } from "@/lib/blog/data";
import { BRAND } from "@/lib/brand";

// typedRoutes workaround: cast new route hrefs until `next dev` regenerates types
type AH = `/${string}`;

// ─── Static generation ────────────────────────────────────────────────────────

export function generateStaticParams() {
  return SUPPORTED_CITIES.map((c) => ({ city: c.slug }));
}

// ─── Metadata ─────────────────────────────────────────────────────────────────

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city } = await params;
  const cityConfig = getCityConfig(city);
  if (!cityConfig) return { title: "Page Not Found" };

  return generateSEOMetadata({
    title: `Beauty & Wellness Services in ${cityConfig.name} | Zynkio`,
    description: `Book verified salons, spas, bridal makeup artists, and home beauty services in ${cityConfig.name}. Compare prices, read reviews, and book instantly on Zynkio.`,
    path: `/city-services/${city}`,
    keywords: [
      `beauty services ${cityConfig.name.toLowerCase()}`,
      `salon ${cityConfig.name.toLowerCase()}`,
      `spa ${cityConfig.name.toLowerCase()}`,
      `beauty booking ${cityConfig.name.toLowerCase()}`,
      `zynkio ${cityConfig.name.toLowerCase()}`,
    ],
  });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function CityLandingPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const cityConfig = getCityConfig(city);
  if (!cityConfig) notFound();

  const cityBlogPosts = getBlogPostsByCity(cityConfig.name);

  const schemas = [
    getBreadcrumbSchema([
      { name: "Home", url: BRAND.url },
      {
        name: `Beauty Services in ${cityConfig.name}`,
        url: `${BRAND.url}/city-services/${city}`,
      },
    ]),
    getFAQSchema([
      {
        question: `What beauty services are available in ${cityConfig.name} on Zynkio?`,
        answer: `Zynkio offers salons, spas, bridal makeup artists, and home beauty services in ${cityConfig.name}. All professionals are verified with real customer reviews and transparent pricing.`,
      },
      {
        question: `How do I book a beauty service in ${cityConfig.name}?`,
        answer: `Browse profiles on Zynkio, select your preferred service and professional in ${cityConfig.name}, pick a time slot, and confirm your booking instantly — no phone calls needed.`,
      },
      {
        question: `Are beauty professionals in ${cityConfig.name} on Zynkio verified?`,
        answer: `Yes. Every professional listed in ${cityConfig.name} on Zynkio is identity-verified and reviewed for service quality. All customer reviews come from confirmed bookings.`,
      },
    ]),
  ];

  return (
    <>
      <JsonLd data={schemas} />

      <main className="min-h-screen bg-background">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="bg-muted/50 border-b border-border"
        >
          <div className="container mx-auto px-4 py-2 text-sm text-muted-foreground flex items-center gap-2">
            <Link href="/" className="hover:text-primary transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-foreground">{cityConfig.name}</span>
          </div>
        </nav>

        {/* Hero */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-background py-12 md:py-20 border-b border-border">
          <div className="container mx-auto px-4 max-w-3xl text-center">
            <p className="text-primary font-semibold text-sm uppercase tracking-wider mb-2">
              {cityConfig.state}
            </p>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4 leading-tight">
              Beauty &amp; Wellness Services in {cityConfig.name}
            </h1>
            <p className="text-muted-foreground text-base md:text-lg mb-8">
              {cityConfig.description}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {cityConfig.areas.map((area) => (
                <span
                  key={area}
                  className="bg-primary/10 text-primary text-xs font-medium px-3 py-1 rounded-full"
                >
                  {area}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Service categories */}
        <section className="container mx-auto px-4 py-12 max-w-5xl">
          <h2 className="text-xl font-bold text-foreground mb-6 text-center">
            Browse Services in {cityConfig.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SERVICE_TYPES.map((svc) => (
              <Link
                key={svc.slug}
                href={{ pathname: `/city-services/${city}/${svc.slug}` }}
                className="bg-card border border-border rounded-2xl p-6 hover:border-primary hover:shadow-md transition-all"
              >
                <h3 className="font-bold text-foreground mb-2">
                  {svc.labelPlural}
                </h3>
                <p className="text-xs text-muted-foreground line-clamp-3">
                  {svc.intro}
                </p>
                <span className="mt-4 inline-block text-primary text-sm font-semibold">
                  View all →
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Blog posts for this city */}
        {cityBlogPosts.length > 0 && (
          <section className="bg-muted/30 border-t border-border py-10">
            <div className="container mx-auto px-4 max-w-4xl">
              <h2 className="text-xl font-bold text-foreground mb-5">
                Beauty Guides for {cityConfig.name}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {cityBlogPosts.map((post) => (
                  <Link
                    key={post.slug}
                    href={{ pathname: `/blog/${post.slug}` }}
                    className="bg-card border border-border rounded-xl p-4 hover:shadow-sm transition-shadow"
                  >
                    <p className="text-xs text-primary font-medium mb-1">
                      {post.category.replace(/-/g, " ")}
                    </p>
                    <h3 className="text-sm font-semibold text-foreground hover:text-primary transition-colors">
                      {post.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {post.excerpt}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* CTA */}
        <div className="py-12 text-center">
          <div className="container mx-auto px-4 max-w-xl">
            <h2 className="text-xl font-bold text-foreground mb-3">
              Find Verified Professionals in {cityConfig.name}
            </h2>
            <p className="text-muted-foreground mb-6">
              Join thousands of customers in {cityConfig.name} who trust Zynkio
              for their beauty and wellness needs.
            </p>
            <Link
              href="/salons"
              className="inline-block bg-primary text-primary-foreground px-8 py-3 rounded-full font-semibold hover:bg-primary/90 transition-colors"
            >
              Book Now in {cityConfig.name}
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
