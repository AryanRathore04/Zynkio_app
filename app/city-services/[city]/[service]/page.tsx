import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { connectDB } from "@/lib/mongodb";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  getBreadcrumbSchema,
  getFAQSchema,
  getItemListSchema,
  getLocalBusinessSchema,
} from "@/lib/seo/schemas";
import { buildCityServiceMetadata } from "@/lib/seo/metadata";
import {
  getCityConfig,
  getServiceConfig,
  getAllCityServiceParams,
  getCityFAQs,
  SERVICE_TYPES,
  type CityConfig,
  type ServiceConfig,
} from "@/lib/seo/cityConfig";
import { getBlogPostsByCity } from "@/lib/blog/data";
import { BRAND } from "@/lib/brand";

// typedRoutes workaround: cast new route hrefs until `next dev` regenerates types
type AH = `/${string}`;

// ─── Static generation ────────────────────────────────────────────────────────

export function generateStaticParams() {
  return getAllCityServiceParams();
}

// ─── Metadata ─────────────────────────────────────────────────────────────────

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string; service: string }>;
}): Promise<Metadata> {
  const { city, service } = await params;
  const cityConfig = getCityConfig(city);
  const serviceConfig = getServiceConfig(service);

  if (!cityConfig || !serviceConfig) return { title: "Page Not Found" };

  return buildCityServiceMetadata(
    cityConfig.name,
    serviceConfig.labelPlural,
    service
  );
}

// ─── Data fetching ────────────────────────────────────────────────────────────

interface VendorListing {
  id: string;
  name: string;
  description?: string;
  rating?: number;
  totalBookings?: number;
  profileImage?: string;
  city?: string;
  serviceType?: string;
}

async function getVendorsByCity(
  city: string,
  serviceType: string,
  limit = 20
): Promise<VendorListing[]> {
  try {
    await connectDB();
    const Vendor = (await import("@/models/Vendor")).default;

    // Map service slug to query field values
    const serviceTypeMap: Record<string, string[]> = {
      salons: ["salon", "parlour", "unisex"],
      spa: ["spa", "wellness"],
      bridal: ["bridal", "makeup"],
      home: ["home"],
    };
    const typeKeywords = serviceTypeMap[serviceType] ?? [];

    const query: Record<string, unknown> = {
      status: "approved",
      "businessAddress.city": { $regex: new RegExp(city, "i") },
    };

    // Filter by service type if specific keywords are available
    if (typeKeywords.length > 0) {
      query.$or = [
        {
          serviceType: {
            $in: typeKeywords.map((k) => new RegExp(k, "i")),
          },
        },
        {
          businessType: {
            $in: typeKeywords.map((k) => new RegExp(k, "i")),
          },
        },
      ];
    }

    const vendors = await Vendor.find(query)
      .select(
        "businessName businessType businessAddress.city description rating totalBookings profileImage serviceType"
      )
      .sort({ rating: -1, totalBookings: -1 })
      .limit(limit)
      .lean();

    return vendors.map((v: any) => ({
      id: v._id.toString(),
      name: v.businessName,
      description: v.description,
      rating: v.rating,
      totalBookings: v.totalBookings,
      profileImage: v.profileImage,
      city: v.businessAddress?.city,
      serviceType: v.serviceType,
    }));
  } catch {
    return [];
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function CityServicePage({
  params,
}: {
  params: Promise<{ city: string; service: string }>;
}) {
  const { city, service } = await params;

  const cityConfig = getCityConfig(city);
  const serviceConfig = getServiceConfig(service);

  if (!cityConfig || !serviceConfig) notFound();

  const [vendors, cityBlogPosts] = await Promise.all([
    getVendorsByCity(city, service),
    Promise.resolve(getBlogPostsByCity(cityConfig.name)),
  ]);

  const pageUrl = `${BRAND.url}/city-services/${city}/${service}`;
  const faqs = getCityFAQs(cityConfig, serviceConfig);

  const schemas = [
    getBreadcrumbSchema([
      { name: "Home", url: BRAND.url },
      { name: cityConfig.name, url: `${BRAND.url}/city-services/${city}` },
      {
        name: serviceConfig.labelPlural,
        url: pageUrl,
      },
    ]),
    getFAQSchema(faqs),
    getItemListSchema(
      `Best ${serviceConfig.labelPlural} in ${cityConfig.name}`,
      vendors.slice(0, 10).map((v) => ({
        name: v.name,
        url: `${BRAND.url}/salon/${v.id}`,
        description: v.description,
        image: v.profileImage,
      }))
    ),
    // Add LocalBusiness schemas for first 3 vendors (rich snippets)
    ...vendors.slice(0, 3).map((v) =>
      getLocalBusinessSchema({
        name: v.name,
        description: v.description,
        url: `${BRAND.url}/salon/${v.id}`,
        image: v.profileImage,
        rating: v.rating,
        reviewCount: v.totalBookings,
        address: { city: v.city ?? cityConfig.name, country: "IN" },
        businessType: v.serviceType,
      })
    ),
  ];

  return (
    <>
      <JsonLd data={schemas} />

      <main className="min-h-screen bg-background">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="bg-muted/50 border-b border-border">
          <div className="container mx-auto px-4 py-2 text-sm text-muted-foreground flex items-center gap-2">
            <Link href="/" className="hover:text-primary transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link
              href={{ pathname: `/city-services/${city}` }}
              className="hover:text-primary transition-colors"
            >
              {cityConfig.name}
            </Link>
            <span>/</span>
            <span className="text-foreground">{serviceConfig.labelPlural}</span>
          </div>
        </nav>

        {/* Hero */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-background py-12 md:py-16 border-b border-border">
          <div className="container mx-auto px-4 max-w-4xl">
            <p className="text-primary font-semibold text-sm uppercase tracking-wider mb-2">
              {cityConfig.name}, {cityConfig.state}
            </p>

            {/* ── Single H1 for this page ── */}
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-4 leading-tight">
              Best {serviceConfig.labelPlural} in {cityConfig.name}
            </h1>

            <p className="text-muted-foreground text-base md:text-lg mb-6 max-w-3xl">
              {serviceConfig.intro} Discover verified {serviceConfig.labelPlural.toLowerCase()} in{" "}
              {cityConfig.name} on Zynkio — real reviews, transparent prices, instant booking.
            </p>

            <div className="flex flex-wrap gap-2">
              {cityConfig.areas.slice(0, 5).map((area) => (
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

        {/* Vendor listings */}
        <section className="container mx-auto px-4 py-10 max-w-5xl">
          <h2 className="text-xl font-bold text-foreground mb-6">
            {vendors.length > 0
              ? `${vendors.length} Verified ${serviceConfig.labelPlural} in ${cityConfig.name}`
              : `${serviceConfig.labelPlural} in ${cityConfig.name}`}
          </h2>

          {vendors.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
              {vendors.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          ) : (
            <div className="bg-muted/40 rounded-2xl p-10 text-center mb-10">
              <p className="text-muted-foreground mb-4">
                We&apos;re growing our network of{" "}
                {serviceConfig.labelPlural.toLowerCase()} in {cityConfig.name}.
                New verified professionals are added weekly.
              </p>
              <Link
                href="/salons"
                className="inline-block bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                Browse All Professionals
              </Link>
            </div>
          )}
        </section>

        {/* About this city section (keyword-rich) */}
        <section className="bg-muted/30 border-y border-border py-10">
          <div className="container mx-auto px-4 max-w-4xl">
            <h2 className="text-xl font-bold text-foreground mb-4">
              {serviceConfig.labelPlural} in {cityConfig.name} — Everything You Need to Know
            </h2>
            <div className="prose text-muted-foreground max-w-none space-y-4">
              <p>
                {cityConfig.description} Whether you are looking for a quick appointment or a full
                luxury treatment, {cityConfig.name}&apos;s beauty scene has grown tremendously and
                now rivals major metro cities for quality and affordability.
              </p>
              <p>
                Finding the right{" "}
                {serviceConfig.label.toLowerCase()} in {cityConfig.name} used to mean relying on
                word-of-mouth or trial and error. Zynkio changes that — every{" "}
                {serviceConfig.label.toLowerCase()} on the platform is verified, with a real
                portfolio, genuine customer reviews, and fully transparent pricing. You can compare
                multiple {serviceConfig.labelPlural.toLowerCase()} side by side and book in seconds.
              </p>
              <p>
                Popular areas for {serviceConfig.labelPlural.toLowerCase()} in {cityConfig.name}{" "}
                include{" "}
                {cityConfig.areas.join(", ")}. Whether you are in the city centre or a
                developing residential area, Zynkio has professionals who serve your locality.
              </p>
            </div>
          </div>
        </section>

        {/* Other service categories for this city */}
        <section className="container mx-auto px-4 py-10 max-w-5xl">
          <h2 className="text-xl font-bold text-foreground mb-5">
            Other Services in {cityConfig.name}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {SERVICE_TYPES.filter((s) => s.slug !== service).map((svc) => (
              <Link
                key={svc.slug}
                href={{ pathname: `/city-services/${city}/${svc.slug}` }}
                className="bg-card border border-border rounded-xl p-4 text-center hover:border-primary hover:shadow-sm transition-all"
              >
                <p className="font-semibold text-foreground text-sm">
                  {svc.labelPlural}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  in {cityConfig.name}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Related blog posts */}
        {cityBlogPosts.length > 0 && (
          <section className="bg-muted/30 border-t border-border py-10">
            <div className="container mx-auto px-4 max-w-4xl">
              <h2 className="text-xl font-bold text-foreground mb-5">
                Beauty Guides for {cityConfig.name}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {cityBlogPosts.slice(0, 4).map((post) => (
                  <Link
                    key={post.slug}
                    href={{ pathname: `/blog/${post.slug}` }}
                    className="bg-card border border-border rounded-xl p-4 hover:shadow-sm transition-shadow"
                  >
                    <p className="text-xs text-muted-foreground mb-1">
                      {post.category.replace(/-/g, " ")}
                    </p>
                    <h3 className="text-sm font-semibold text-foreground hover:text-primary transition-colors line-clamp-2">
                      {post.title}
                    </h3>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* FAQ section */}
        <section className="container mx-auto px-4 py-10 max-w-3xl">
          <h2 className="text-xl font-bold text-foreground mb-6">
            Frequently Asked Questions
          </h2>
          <dl className="space-y-4">
            {faqs.map((faq, i) => (
              <div key={i} className="bg-muted/50 rounded-xl p-5">
                <dt className="font-semibold text-foreground mb-2">
                  {faq.question}
                </dt>
                <dd className="text-muted-foreground text-sm leading-relaxed">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Bottom CTA */}
        <div className="bg-primary/5 border-t border-border py-10 text-center">
          <div className="container mx-auto px-4 max-w-2xl">
            <h2 className="text-xl font-bold text-foreground mb-3">
              Book {serviceConfig.labelPlural} in {cityConfig.name} Today
            </h2>
            <p className="text-muted-foreground mb-6">
              Trusted by thousands of customers in {cityConfig.name}. Book
              verified {serviceConfig.labelPlural.toLowerCase()} on Zynkio —
              fast, easy, and reliable.
            </p>
            <Link
              href="/salons"
              className="inline-block bg-primary text-primary-foreground px-8 py-3 rounded-full font-semibold hover:bg-primary/90 transition-colors"
            >
              Book Now
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}

// ─── VendorCard ───────────────────────────────────────────────────────────────

function VendorCard({ vendor }: { vendor: VendorListing }) {
  return (
    <Link
      href={`/salon/${vendor.id}`}
      className="bg-card border border-border rounded-2xl overflow-hidden hover:shadow-md transition-shadow flex flex-col"
    >
      {/* Image */}
      <div className="relative h-40 bg-muted">
        {vendor.profileImage ? (
          <img
            src={vendor.profileImage}
            alt={`${vendor.name} profile`}
            className="w-full h-full object-cover"
            loading="lazy"
            width={400}
            height={160}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-primary/5">
            <span className="text-3xl font-bold text-primary/30">
              {vendor.name.charAt(0)}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col">
        <h3 className="font-semibold text-foreground text-sm mb-1 line-clamp-1">
          {vendor.name}
        </h3>

        {vendor.description && (
          <p className="text-xs text-muted-foreground line-clamp-2 mb-2 flex-1">
            {vendor.description}
          </p>
        )}

        <div className="flex items-center justify-between mt-auto pt-2 border-t border-border">
          {vendor.rating != null && (
            <span className="text-xs font-semibold text-amber-600">
              ★ {vendor.rating.toFixed(1)}
            </span>
          )}
          {vendor.totalBookings != null && vendor.totalBookings > 0 && (
            <span className="text-xs text-muted-foreground">
              {vendor.totalBookings}+ bookings
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
