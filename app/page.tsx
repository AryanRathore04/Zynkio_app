import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { connectDB } from "@/lib/mongodb";
import { getImageSrc } from "@/lib/cloudfront-utils";
import { Button } from "@/components/ui/button";
import { HeaderWrapper } from "@/components/nav/HeaderWrapper";
import MobileLogoHeader from "@/components/nav/mobile-logo-header";
import { BottomNav } from "@/components/nav/bottom-nav";
import { HomeSearch } from "@/components/home/HomeSearch";
import { DynamicFooter } from "@/components/home/DynamicFooter";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { ReportProblemButton } from "@/components/home/ReportProblemButton";
import dynamic from "next/dynamic";
import { JsonLd } from "@/components/seo/JsonLd";
import { getOrganizationSchema, getWebSiteSchema } from "@/lib/seo/schemas";

// Lazy load heavy client components that are below the fold
const HomePageSalons = dynamic(
  () => import("@/components/home/HomePageSalons").then(mod => ({ default: mod.HomePageSalons })),
  {
    loading: () => <SalonSectionsSkeleton />,
    ssr: true,
  }
);

// Smart recommendation & personalization components
const SmartWelcomeBanner = dynamic(
  () => import("@/components/home/SmartWelcomeBanner").then(mod => ({ default: mod.SmartWelcomeBanner })),
  { loading: () => null }
);

const PersonalizedFeed = dynamic(
  () => import("@/components/recommendations/PersonalizedFeed").then(mod => ({ default: mod.PersonalizedFeed })),
  {
    loading: () => <PersonalizedFeedSkeleton />,
  }
);

// Types
interface FeaturedSalon {
  id: string;
  name: string;
  image: string;
  rating: number;
  reviewCount: number;
  location: string;
  services: string[];
  priceRange: string;
  isOpen: boolean;
  serviceType?: "home" | "in_store" | "both";
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  businessAddress?: {
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
}

interface CityData {
  city: string;
  count: number;
  avgRating: number;
}

interface CategoryData {
  category: string;
  count: number;
}

interface PlatformStats {
  totalVendors: number;
  totalBookings: number;
  totalCities: number;
  premiumVendors: number;
}

interface CategorizedSalons {
  byLocation: { [key: string]: FeaturedSalon[] };
  byRating: { topRated: FeaturedSalon[]; trending: FeaturedSalon[] };
  byService: { [key: string]: FeaturedSalon[] };
}

// Server-side data fetching with caching
async function getHomePageData() {
  try {
    await connectDB();
    const Vendor = (await import("@/models/Vendor")).default;
    const Service = (await import("@/models/Service")).default;

    // Start ALL independent fetches in parallel (stats + salons)
    const [statsResults, salons] = await Promise.all([
      // Stats aggregations in parallel
      Promise.all([
        // City stats
        Vendor.aggregate([
          { $match: { status: "approved" } },
          {
            $group: {
              _id: "$businessAddress.city",
              count: { $sum: 1 },
              avgRating: { $avg: "$rating" },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 10 },
          {
            $project: {
              city: "$_id",
              count: 1,
              avgRating: { $round: ["$avgRating", 1] },
              _id: 0,
            },
          },
        ]),

        // Category stats
        Vendor.aggregate([
          { $match: { status: "approved" } },
          { $unwind: "$services" },
          {
            $group: {
              _id: { $toLower: "$services.category" },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
          {
            $project: {
              category: "$_id",
              count: 1,
              _id: 0,
            },
          },
        ]),

        // Combined platform stats in single aggregation
        Vendor.aggregate([
          { $match: { status: "approved" } },
          {
            $group: {
              _id: null,
              totalVendors: { $sum: 1 },
              totalBookings: { $sum: "$totalBookings" },
              premiumVendors: {
                $sum: { $cond: [{ $gte: ["$rating", 4.5] }, 1, 0] },
              },
              cities: { $addToSet: "$businessAddress.city" },
            },
          },
          {
            $project: {
              totalVendors: 1,
              totalBookings: 1,
              premiumVendors: 1,
              totalCities: { $size: "$cities" },
              _id: 0,
            },
          },
        ]),
      ]),

      // Salons fetch - runs in parallel with stats
      Vendor.find({ status: "approved" })
        .select(
          "businessName businessType businessAddress.city businessAddress.state businessAddress.street businessAddress.zipCode businessAddress.coordinates rating totalBookings profileImage description serviceType",
        )
        .sort({ rating: -1, totalBookings: -1 })
        .limit(50)
        .lean(),
    ]);

    const [cityStats, categoryStats, platformStatsResult] = statsResults;

    // Fetch services only for displayed salons
    const vendorIds = salons.map((salon: any) => salon._id);
    const services = await Service.find({
      isActive: true,
      vendorId: { $in: vendorIds },
    })
      .select("vendorId category price")
      .lean();

    // Create vendor to services mapping and minimum price mapping
    const vendorServicesMap: { [vendorId: string]: string[] } = {};
    const vendorMinPriceMap: { [vendorId: string]: number } = {};
    services.forEach((service: any) => {
      const vendorId = service.vendorId.toString();
      if (!vendorServicesMap[vendorId]) {
        vendorServicesMap[vendorId] = [];
      }
      if (
        service.category &&
        !vendorServicesMap[vendorId].includes(service.category)
      ) {
        vendorServicesMap[vendorId].push(service.category);
      }
      // Track minimum price for this vendor
      if (service.price) {
        if (
          !vendorMinPriceMap[vendorId] ||
          service.price < vendorMinPriceMap[vendorId]
        ) {
          vendorMinPriceMap[vendorId] = service.price;
        }
      }
    });

    // Transform salons
    const transformedSalons: FeaturedSalon[] = salons.map((salon: any) => {
      const vendorId = salon._id.toString();
      const minPrice = vendorMinPriceMap[vendorId];
      return {
        id: vendorId,
        name: salon.businessName,
        image: salon.profileImage
          ? getImageSrc(salon.profileImage)
          : "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=400&fit=crop",
        rating: salon.rating || 4.5,
        reviewCount: salon.totalBookings || 0,
        location: salon.businessAddress?.city
          ? `${salon.businessAddress.city}${
              salon.businessAddress.state
                ? ", " + salon.businessAddress.state
                : ""
            }`
          : "Location",
        city: salon.businessAddress?.city || "",
        services: [salon.businessType || "Beauty & Wellness"],
        priceRange: minPrice ? `₹${minPrice}` : "₹50",
        isOpen: true,
        serviceType: salon.serviceType || "in_store",
        // Include coordinates for location-based filtering
        businessAddress: salon.businessAddress
          ? {
              coordinates: salon.businessAddress.coordinates || null,
            }
          : undefined,
        coordinates: salon.businessAddress?.coordinates || null,
      };
    });

    // Categorize salons - limit each category for performance
    const byLocation: { [key: string]: FeaturedSalon[] } = {};
    transformedSalons.forEach((salon: any) => {
      if (salon.city) {
        if (!byLocation[salon.city]) byLocation[salon.city] = [];
        // Limit to 4 per location for homepage
        if (byLocation[salon.city].length < 4) {
          byLocation[salon.city].push(salon);
        }
      }
    });

    const topRated = transformedSalons
      .filter((s) => s.rating >= 4.5)
      .slice(0, 4); // Reduced from 12 to 4 for homepage
    const trending = transformedSalons
      .filter((s) => s.reviewCount >= 10)
      .sort((a, b) => b.reviewCount - a.reviewCount)
      .slice(0, 4); // Reduced from 12 to 4 for homepage

    // Categorize by service using actual service categories from Service model
    const byService: { [key: string]: FeaturedSalon[] } = {};
    transformedSalons.forEach((salon: any) => {
      const vendorId = salon.id;
      const serviceCategories = vendorServicesMap[vendorId] || [];

      serviceCategories.forEach((category: string) => {
        const categoryKey = category.toLowerCase();
        if (!byService[categoryKey]) byService[categoryKey] = [];
        // Add salon to this category if not already there
        if (
          !byService[categoryKey].find((s: FeaturedSalon) => s.id === salon.id)
        ) {
          byService[categoryKey].push(salon);
        }
      });
    });

    return {
      salons: transformedSalons,
      categorizedSalons: {
        byLocation,
        byRating: { topRated, trending },
        byService,
      } as CategorizedSalons,
      cities: cityStats as CityData[],
      categories: categoryStats as CategoryData[],
      platformStats: {
        totalVendors: platformStatsResult[0]?.totalVendors || 0,
        totalBookings: platformStatsResult[0]?.totalBookings || 0,
        totalCities: platformStatsResult[0]?.totalCities || 0,
        premiumVendors: platformStatsResult[0]?.premiumVendors || 0,
      } as PlatformStats,
    };
  } catch (error) {
    console.error("Error fetching home page data:", error);
    // Return empty fallback data
    return {
      salons: [],
      categorizedSalons: {
        byLocation: {},
        byRating: { topRated: [], trending: [] },
        byService: {},
      } as CategorizedSalons,
      cities: [] as CityData[],
      categories: [] as CategoryData[],
      platformStats: {
        totalVendors: 0,
        totalBookings: 0,
        totalCities: 0,
        premiumVendors: 0,
      } as PlatformStats,
    };
  }
}

// Loading fallback for Suspense
function SalonSectionsSkeleton() {
  return (
    <div className="py-8">
      <div className="container mx-auto px-4">
        <div className="h-8 w-48 bg-muted rounded animate-pulse mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-64 bg-muted rounded-lg animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function PersonalizedFeedSkeleton() {
  return (
    <div className="py-6">
      <div className="container mx-auto px-4 space-y-8">
        {/* Rebook section skeleton */}
        <div>
          <div className="h-7 w-56 bg-muted rounded animate-pulse mb-3" />
          <div className="flex gap-4 overflow-hidden">
            {[1, 2, 3].map((i) => (
              <div key={i} className="min-w-[180px] sm:min-w-[280px] h-32 bg-muted rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
        {/* Recommended section skeleton */}
        <div>
          <div className="h-7 w-48 bg-muted rounded animate-pulse mb-3" />
          <div className="flex gap-4 overflow-hidden">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="min-w-[160px] sm:min-w-[220px] h-72 bg-muted rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Page metadata ────────────────────────────────────────────────────────────
export const metadata: Metadata = {
  // Use `absolute` so the layout's "%s | Zynkio" template does not double-append
  title: {
    absolute: "Zynkio | Beauty, Salon & Home Services Platform",
  },
  description:
    "Book verified salons, spas, bridal artists & home beauty services near you with Zynkio. Discover trusted professionals in your city instantly.",
  alternates: {
    canonical: "https://zynkio.com",
  },
  keywords: [
    "salon booking india",
    "beauty services near me",
    "spa booking indore",
    "bridal makeup artist india",
    "home beauty services",
    "salon near me",
    "zynkio",
    "beauty marketplace india",
  ],
  openGraph: {
    title: "Zynkio | Beauty, Salon & Home Services Platform",
    description:
      "Book verified salons, spas, bridal artists & home beauty services near you with Zynkio. Discover trusted professionals in your city instantly.",
    url: "https://zynkio.com",
    type: "website",
    locale: "en_IN",
    siteName: "Zynkio",
    images: [
      {
        url: "https://zynkio.com/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Zynkio – India's Hyperlocal Beauty & Wellness Booking Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Zynkio | Beauty, Salon & Home Services Platform",
    description:
      "Book verified salons, spas, bridal artists & home beauty services near you with Zynkio. Discover trusted professionals in your city instantly.",
  },
};

// Revalidate every 5 minutes for ISR
export const revalidate = 300;

export default async function HomePage() {
  const data = await getHomePageData();
  const {
    salons,
    categorizedSalons,
    cities,
    categories,
    platformStats,
  } = data;

  return (
    <div className="min-h-screen bg-background">
      {/* Structured Data — Organisation + WebSite for homepage */}
      <JsonLd data={[getOrganizationSchema(), getWebSiteSchema()]} />

      {/* Navigation Header - Hidden on mobile */}
      <HeaderWrapper bg="#F2EAE0" />

      {/* Mobile-only Logo Header */}
      <MobileLogoHeader bg="#F2EAE0" />

      {/* Hero Section */}
      <section
        className="relative flex items-center justify-center overflow-visible"
        style={{ minHeight: "min(70vh, 720px)" }}
      >
        {/* Background Image */}
          <div className="absolute inset-0 z-0">
          <Image
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuAunWmwHkw9dR6RYm_kPsH0Y8rDAAfI1Fsd8BSHTDoSPSGakVNwMAtZg0AYCVzxkMGpkWMefFbHDQZ7wffbydo7xIFhlOI3ToqA5XXGq1SHCVot_jTE5n6LBxmNJyb3c5luvuCwI274rGpds4koRw2i4xm4Gqe4b8TemzQPkuk97eJlBHg4wTBNUNeeTwtuvgrxNYpzDApBF4Am6UhaSiLQWDIy3Lkq8vaqgpcx_IdyvjpNO3_uPKd_y20tthHQYKskpKDxqHBEoOU"
            alt="Spa and salon interior"
            fill
            priority
            quality={75}
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 100vw, 1920px"
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAoDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwABmQAAA="
          />
          <div className="absolute inset-0 bg-black/50" />
          {/* Decorative floating SVG elements — low opacity */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none z-[1]">
            {/* Leaf pattern top-left */}
            <svg className="absolute -top-8 -left-8 w-64 h-64 text-white/[0.04]" viewBox="0 0 200 200" fill="currentColor">
              <path d="M100 10C60 10 20 50 20 100c30-40 60-60 80-60s50 20 80 60c0-50-40-90-80-90z" />
            </svg>
            {/* Spa stone shapes bottom-right */}
            <svg className="absolute -bottom-4 -right-4 w-48 h-48 text-white/[0.04]" viewBox="0 0 200 200" fill="currentColor">
              <ellipse cx="100" cy="140" rx="80" ry="40" />
              <ellipse cx="100" cy="100" rx="60" ry="30" />
              <ellipse cx="100" cy="70" rx="40" ry="20" />
            </svg>
            {/* Scissors icon center-right */}
            <svg className="absolute top-1/4 right-[10%] w-20 h-20 text-white/[0.06]" fill="none" stroke="currentColor" strokeWidth={1} viewBox="0 0 24 24">
              <circle cx="6" cy="6" r="3" />
              <circle cx="6" cy="18" r="3" />
              <path d="M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12" />
            </svg>
          </div>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 container mx-auto px-4 py-16 md:py-24 flex flex-col items-center justify-center">
          {/* Smart Welcome Banner - Personalized Greeting */}
          <Suspense fallback={null}>
            <SmartWelcomeBanner salonCount={salons.length} />
          </Suspense>

          {/* ── SEO: Single H1 (responsive text size) ─────────────────── */}
          <h1 className="text-3xl sm:text-4xl md:text-4xl lg:text-5xl xl:text-6xl font-semibold text-white mb-3 md:mb-5 leading-tight text-center max-w-4xl">
            Zynkio &ndash; India&apos;s Hyperlocal Beauty &amp; Wellness Booking Platform
          </h1>

          {/* Above-the-fold description — keyword optimised */}
          <p style={{ color: '#F0E9DF' }} className="text-xs sm:text-sm md:text-sm lg:text-base max-w-3xl mx-auto mb-5 md:mb-6 text-center">
            Zynkio connects customers with verified salons, spas, bridal artists,
            and home service professionals. Discover and book trusted beauty and
            wellness services in your city instantly.
          </p>

          {/* CTA Buttons — desktop only */}
          <div className="hidden md:flex items-center justify-center gap-4">
            <Button
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-6 py-3 font-semibold text-sm shadow-lg hover:shadow-xl transition-all"
              asChild
            >
              <Link href="/salons">Book Appointment</Link>
            </Button>
            <Button
              variant="outline"
              className="bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/20 rounded-full px-6 py-3 font-semibold text-sm shadow-lg"
              asChild
            >
              <Link href="/become-partner">Become a Partner</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Search Card - Positioned to overlap hero and content (half in, half out) */}
      <div
        className="relative z-20 mb-8 md:mb-10"
        style={{ marginTop: "-40px" }}
      >
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <HomeSearch />
          </div>
        </div>
      </div>

      {/* Personalized Feed - Recommendations, Rebook, Trending */}
      <PersonalizedFeed fallbackSalons={categorizedSalons.byRating.topRated.map(s => ({
        id: s.id,
        name: s.name,
        image: s.image,
        rating: s.rating,
        reviewCount: s.reviewCount,
        location: s.location,
        priceRange: s.priceRange,
      }))} />

      {/* Browse by Category */}
      <section className="py-10 md:py-16 bg-background">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-16">
          <div className="mb-8 md:mb-10 text-center">
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-foreground mb-3">
              Browse by Category
            </h2>
            <p className="text-base md:text-lg text-muted-foreground">
              Find the perfect service for your needs
            </p>
          </div>
          <CategoryGrid categories={categories} />
        </div>
      </section>

      {/* Decorative Wave Divider */}
      <div className="relative h-12 md:h-16 bg-background overflow-hidden" aria-hidden="true">
        <svg className="absolute bottom-0 w-full h-full text-muted/30" preserveAspectRatio="none" viewBox="0 0 1440 64" fill="none">
          <path d="M0 32C240 0 480 64 720 32C960 0 1200 64 1440 32V64H0V32Z" fill="currentColor" opacity="0.3" />
          <path d="M0 40C360 12 720 56 1080 28C1260 14 1350 20 1440 40V64H0V40Z" fill="currentColor" opacity="0.15" />
        </svg>
      </div>

      {/* Salons by Category - Client Component with Location Filtering */}
      <HomePageSalons categorizedSalons={categorizedSalons} />

      {/* Decorative Wave Divider before Footer */}
      <div className="relative h-10 md:h-14 bg-background overflow-hidden" aria-hidden="true">
        <svg className="absolute bottom-0 w-full h-full text-muted" preserveAspectRatio="none" viewBox="0 0 1440 56" fill="none">
          <path d="M0 28C360 56 720 0 1080 28C1260 42 1350 35 1440 28V56H0V28Z" fill="currentColor" opacity="0.2" />
        </svg>
      </div>

      {/* Footer */}
      <footer className="bg-muted py-10 border-t border-border">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            <div>
              <h3 className="font-bold text-foreground mb-3">Company</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link
                    href="/about"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    About us
                  </Link>
                </li>
                <li>
                  <Link
                    href="/about"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Careers
                  </Link>
                </li>
                <li>
                  <Link
                    href="/about"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Press
                  </Link>
                </li>
                <li>
                  <Link
                    href="/help"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Contact
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-3">For customers</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link
                    href="/help"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link
                    href="/about"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    How it works
                  </Link>
                </li>
                <li>
                  <Link
                    href="/about"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Wellness tips
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-3">For partners</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link
                    href="/become-partner"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Become a partner
                  </Link>
                </li>
                <li>
                  <Link
                    href="/about"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Partner resources
                  </Link>
                </li>
                <li>
                  <Link
                    href="/about"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Success stories
                  </Link>
                </li>
                <li>
                  <Link
                    href="/signin?type=vendor"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Partner login
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-3">Legal</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link
                    href="/privacy"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Terms
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Cookies
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Accessibility
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-3">Support</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link
                    href="/help"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    Help Center
                  </Link>
                </li>
                <li>
                  <ReportProblemButton />
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-border mt-8 pt-6 flex flex-col md:flex-row justify-between items-center">
            <DynamicFooter />
            <div className="flex items-center gap-4 mt-3 md:mt-0">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow us on Instagram (opens in new tab)"
                className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              >
                Instagram
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow us on Twitter (opens in new tab)"
                className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              >
                Twitter
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow us on LinkedIn (opens in new tab)"
                className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              >
                LinkedIn
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Spacer for mobile bottom navigation */}
      <div className="h-20 lg:hidden" />

      {/* Mobile Bottom Navigation */}
      <BottomNav activeTab="explore" />
    </div>
  );
}
