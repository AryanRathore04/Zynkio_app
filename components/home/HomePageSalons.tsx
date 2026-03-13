"use client";

import { useMemo, useEffect, useState, memo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useUserLocation } from "@/hooks/useUserLocation";
import { Store, Home } from "lucide-react";

// Category-specific fallback images — module-scoped to avoid recreation
const CATEGORY_IMAGES: Record<string, string> = {
  hair: "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=300&fit=crop",
  spa: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=400&h=300&fit=crop",
  massage: "https://images.unsplash.com/photo-1519823551278-64ac92734fb1?w=400&h=300&fit=crop",
  beauty: "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=400&h=300&fit=crop",
  makeup: "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=400&h=300&fit=crop",
  facial: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=400&h=300&fit=crop",
  nails: "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=400&h=300&fit=crop",
  wellness: "https://images.unsplash.com/photo-1545205597-3d9d02c29597?w=400&h=300&fit=crop",
  waxing: "https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=400&h=300&fit=crop",
};

interface FeaturedSalon {
  id: string;
  name: string;
  image: string;
  rating: number;
  reviewCount: number;
  location: string;
  city?: string; // City name for filtering
  services: string[];
  priceRange: string;
  isOpen: boolean;
  serviceType?: "home" | "in_store" | "both"; // Vendor service type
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
  [key: string]: any; // Allow other properties for compatibility
}

interface CategorizedSalons {
  byLocation: { [key: string]: FeaturedSalon[] };
  byRating: { topRated: FeaturedSalon[]; trending: FeaturedSalon[] };
  byService: { [key: string]: FeaturedSalon[] };
}

interface HomePageSalonsProps {
  categorizedSalons: CategorizedSalons;
}

export function HomePageSalons({ categorizedSalons }: HomePageSalonsProps) {
  const { location, hasLocation, status, isLoading } = useUserLocation();
  const [userCity, setUserCity] = useState<string | null>(null);
  const [isFetchingCity, setIsFetchingCity] = useState(false);
  const [serviceTypeFilter, setServiceTypeFilter] = useState<"all" | "home" | "in_store">("all");

  // Initial render optimization - logs removed for production performance

  // Prevent hydration mismatches by deferring location-based filtering
  // until after the component has mounted.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch city name from coordinates — depend on primitives, not the object ref
  useEffect(() => {
    if (!location?.latitude || !location?.longitude) {
      return;
    }

    if (userCity) {
      return;
    }

    const fetchCity = async () => {
      setIsFetchingCity(true);
      try {
        const response = await fetch(
          `/api/geocode/reverse?lat=${location.latitude}&lng=${location.longitude}`,
        );

        if (response.ok) {
          const data = await response.json();
          const cityName =
            data.address?.city || data.address?.town || data.address?.village;

          if (cityName) {
            setUserCity(cityName);
          }
        }
      } catch (error) {
        console.error("[HomePageSalons] Failed to fetch city:", error);
      } finally {
        setIsFetchingCity(false);
      }
    };

    fetchCity();
  }, [location?.latitude, location?.longitude, userCity]);

  // Derive city-sorted salons via useMemo instead of useEffect+setState
  // This eliminates a double-render cycle.
  const clientFilteredSalons = useMemo<CategorizedSalons>(() => {
    if (!mounted) return categorizedSalons;
    if (isLoading || status === "loading" || isFetchingCity) return categorizedSalons;
    if (status === "denied" || status === "unavailable") return categorizedSalons;

    if (userCity) {
      const byServiceSorted: { [key: string]: FeaturedSalon[] } = {};

      Object.entries(categorizedSalons.byService).forEach(
        ([service, salons]) => {
          if (!Array.isArray(salons) || salons.length === 0) {
            byServiceSorted[service] = [];
            return;
          }

          const sortedSalons = [...salons].sort((a, b) => {
            const aCityMatch =
              a.city?.toLowerCase().trim() === userCity.toLowerCase().trim();
            const bCityMatch =
              b.city?.toLowerCase().trim() === userCity.toLowerCase().trim();

            if (aCityMatch && !bCityMatch) return -1;
            if (!aCityMatch && bCityMatch) return 1;
            return 0;
          });

          byServiceSorted[service] = sortedSalons;
        },
      );

      return {
        byLocation: categorizedSalons.byLocation,
        byRating: categorizedSalons.byRating,
        byService: byServiceSorted,
      };
    }

    return categorizedSalons;
  }, [mounted, categorizedSalons, status, isLoading, userCity, isFetchingCity]);

  // Always use clientFilteredSalons which starts with categorizedSalons
  const locationFilteredSalons = clientFilteredSalons;

  // Apply service type filter on top of location-filtered salons
  const filteredSalons = useMemo(() => {
    if (serviceTypeFilter === "all") return locationFilteredSalons;

    const filterFn = (salon: FeaturedSalon) => {
      const vendorType = salon.serviceType || "in_store";
      if (serviceTypeFilter === "home") {
        return vendorType === "home" || vendorType === "both";
      }
      if (serviceTypeFilter === "in_store") {
        return vendorType === "in_store" || vendorType === "both";
      }
      return true;
    };

    return {
      byLocation: Object.fromEntries(
        Object.entries(locationFilteredSalons.byLocation).map(([k, v]) => [
          k,
          v.filter(filterFn),
        ]),
      ),
      byRating: {
        topRated: locationFilteredSalons.byRating.topRated.filter(filterFn),
        trending: locationFilteredSalons.byRating.trending.filter(filterFn),
      },
      byService: Object.fromEntries(
        Object.entries(locationFilteredSalons.byService).map(([k, v]) => [
          k,
          v.filter(filterFn),
        ]),
      ),
    };
  }, [locationFilteredSalons, serviceTypeFilter]);

  return (
    <section className="py-10 md:py-16 bg-background">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-16">
        <div className="mb-8 md:mb-12 text-center">
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-foreground mb-3">
            {"Discover Salons & Spas"}
          </h2>
          <p className="text-base md:text-lg text-muted-foreground">
            Browse top-rated shops across different categories
          </p>

          {/* Location Status Indicator */}
          {mounted && (isLoading || status === "loading" || isFetchingCity) && (
            <div className="mt-4 flex items-center justify-center gap-2 text-primary">
              <svg
                className="animate-spin h-5 w-5"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <span className="text-sm font-medium">
                {isFetchingCity
                  ? "Detecting your city..."
                  : "Finding your location..."}
              </span>
            </div>
          )}

          {mounted && userCity && (
            <div className="mt-4 text-sm text-primary font-medium">
              Showing salons in {userCity} first
            </div>
          )}

          {/* Service Type Toggle — Segmented Slider */}
          <div className="mt-6 flex justify-center">
            <div
              style={{ backgroundColor: '#DBCDBC', border: '1px solid rgba(205,190,171,0.95)' }}
              className="inline-flex items-center gap-1 rounded-full p-1.5 shadow-inner"
            >
              {/* All */}
              <button
                onClick={() => setServiceTypeFilter("all")}
                className={`px-5 py-2 text-sm rounded-full whitespace-nowrap transition-all duration-300 ${
                  serviceTypeFilter === "all"
                    ? "bg-primary text-white font-bold shadow-md"
                    : "text-[#7A7267] font-semibold hover:text-[#433D35]"
                }`}
              >
                All
              </button>

              {/* In-store */}
              <button
                onClick={() => setServiceTypeFilter("in_store")}
                className={`px-5 py-2 text-sm rounded-full flex items-center gap-1.5 whitespace-nowrap transition-all duration-300 ${
                  serviceTypeFilter === "in_store"
                    ? "bg-primary text-white font-bold shadow-md"
                    : "text-[#7A7267] font-semibold hover:text-[#433D35]"
                }`}
              >
                <Store className="h-4 w-4 shrink-0" />
                In-store
              </button>

              {/* Home Service */}
              <button
                onClick={() => setServiceTypeFilter("home")}
                className={`px-5 py-2 text-sm rounded-full flex items-center gap-1.5 whitespace-nowrap transition-all duration-300 ${
                  serviceTypeFilter === "home"
                    ? "bg-primary text-white font-bold shadow-md"
                    : "text-[#7A7267] font-semibold hover:text-[#433D35]"
                }`}
              >
                <Home className="h-4 w-4 shrink-0" />
                Home Service
              </button>
            </div>
          </div>
        </div>

        {/* Category-wise Shops Grid - Dynamic for all categories */}
        <div className="space-y-12 md:space-y-20">
          {Object.entries(filteredSalons.byService).map(
            ([serviceType, salonsInCategory]) => {
              if (!salonsInCategory || salonsInCategory.length === 0)
                return null;

              // Format category name
              const categoryName = serviceType
                .split("-")
                .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                .join(" ");

              const fallbackImage =
                CATEGORY_IMAGES[serviceType.toLowerCase()] ||
                "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=300&fit=crop";

              return (
                <div key={serviceType} className="pt-4">
                  <div className="flex items-center justify-between mb-8 mt-8">
                    <h3 className="text-2xl md:text-3xl font-bold text-foreground">
                      {categoryName}
                    </h3>
                    <Link
                      href={`/salons?services=${serviceType}`}
                      className="text-primary hover:text-primary/80 text-base font-semibold flex items-center gap-1"
                    >
                      View All
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {salonsInCategory.slice(0, 8).map((salon) => {
                      const svcType = salon.serviceType;
                      const svcLabel =
                        svcType === "home"
                          ? "Home Service"
                          : svcType === "both"
                          ? "Home & Store"
                          : "In-store";

                      return (
                        <Link
                          key={`${serviceType}-${salon.id}`}
                          href={`/salon/${salon.id}`}
                          className="group flex flex-col bg-[#F2EBE1] rounded-[1.25rem] overflow-hidden border border-[#CDBEAB]/30 shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all duration-300"
                        >
                          {/* Image */}
                          <div className="relative h-52 overflow-hidden bg-accent">
                            <Image
                              src={salon.image || fallbackImage}
                              alt={salon.name}
                              fill
                              loading="lazy"
                              quality={75}
                              className="object-cover group-hover:scale-105 transition-transform duration-700"
                              sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                              onError={(e) => {
                                const target = e.currentTarget;
                                target.srcset = "";
                                target.src = fallbackImage;
                              }}
                            />

                            {/* Rating badge */}
                            <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-bold shadow-sm text-[#433D35]">
                              <span className="text-amber-500">★</span>
                              <span>{salon.rating}</span>
                              <span className="text-[#7A7267] font-normal">({salon.reviewCount})</span>
                            </div>

                            {/* Service type badge */}
                            <div className="absolute top-4 left-4 px-2.5 py-1 rounded-lg bg-primary text-xs font-bold text-primary-foreground flex items-center gap-1 shadow-sm">
                              {svcType === "home" ? (
                                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
                              ) : (
                                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9h18M3 9l2-5h14l2 5M3 9v11a1 1 0 001 1h3a1 1 0 001-1v-4h4v4a1 1 0 001 1h3a1 1 0 001-1V9" /></svg>
                              )}
                              {svcLabel}
                            </div>
                          </div>

                          {/* Content */}
                          <div className="p-5 flex flex-col flex-1">
                            {/* Name & location */}
                            <div className="mb-2">
                              <h4 className="font-bold text-lg text-[#433D35] line-clamp-1 leading-tight">
                                {salon.name}
                              </h4>
                              <p className="text-sm text-[#7A7267] flex items-center gap-1 mt-1 font-medium">
                                <svg className="w-3.5 h-3.5 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                <span className="truncate">{salon.location}</span>
                              </p>
                            </div>

                            {/* Service tags */}
                            <div className="flex gap-2 mb-4 flex-wrap">
                              {salon.services.slice(0, 3).map((svc: string, i: number) => (
                                <span key={i} className="px-2.5 py-1 bg-[#CDBEAB]/20 rounded-lg text-xs font-bold text-[#7A7267]">
                                  {svc}
                                </span>
                              ))}
                              {salon.services.length > 3 && (
                                <span className="px-2.5 py-1 bg-[#CDBEAB]/20 rounded-lg text-xs font-bold text-[#7A7267]">
                                  +{salon.services.length - 3}
                                </span>
                              )}
                            </div>

                            {/* Pricing */}
                            <div className="mb-4 text-sm font-semibold text-primary">
                              Starting from {salon.priceRange}
                            </div>

                            {/* Footer */}
                            <div className="mt-auto pt-4 border-t border-[#CDBEAB]/20 flex items-center justify-between gap-2">
                              <div className="text-xs text-[#7A7267] font-medium">
                                {salon.isOpen ? (
                                  <>Next: <span className="font-bold text-primary">Available Now</span></>
                                ) : (
                                  <span className="font-bold text-red-400">Fully booked today</span>
                                )}
                              </div>
                              <span className="shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-[0.75rem] text-sm font-bold transition-colors shadow-sm">
                                Book Now
                              </span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            },
          )}

          {/* Show message if no salons in area */}
          {mounted &&
            location?.latitude &&
            Object.keys(filteredSalons.byService).every(
              (key) => filteredSalons.byService[key].length === 0,
            ) && (
              <div className="text-center py-16">
                <div className="mb-6 relative inline-block">
                  {/* Friendly illustration — salon storefront */}
                  <svg className="w-32 h-32 mx-auto text-muted-foreground/60" fill="none" stroke="currentColor" strokeWidth={1} viewBox="0 0 80 80">
                    {/* Building */}
                    <rect x="15" y="30" width="50" height="35" rx="2" strokeWidth={1.5} />
                    {/* Door */}
                    <rect x="32" y="45" width="16" height="20" rx="1" />
                    <circle cx="44" cy="56" r="1.5" fill="currentColor" opacity="0.4" />
                    {/* Window left */}
                    <rect x="20" y="36" width="10" height="8" rx="1" />
                    {/* Window right */}
                    <rect x="50" y="36" width="10" height="8" rx="1" />
                    {/* Roof */}
                    <path d="M10 30L40 12L70 30" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    {/* Ground line */}
                    <path d="M5 65H75" strokeWidth={1} strokeLinecap="round" opacity="0.3" />
                    {/* Location pin */}
                    <path d="M40 2L40 8" strokeWidth={1} strokeLinecap="round" opacity="0.4" />
                    <circle cx="40" cy="0" r="2" fill="currentColor" opacity="0.2" />
                  </svg>
                  {/* Decorative circles */}
                  <div className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-primary/10" />
                  <div className="absolute -bottom-1 -left-3 w-3 h-3 rounded-full bg-primary/15" />
                </div>
                <h3 className="text-2xl font-bold text-foreground mb-2">
                  No salons found nearby
                </h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  We couldn&apos;t find any salons within 50km of your location. Try browsing all salons instead.
                </p>
                <Link
                  href="/salons"
                  className="inline-block bg-primary hover:bg-primary/85 text-primary-foreground font-semibold px-6 py-3 rounded-lg transition-colors"
                >
                  Browse All Salons
                </Link>
              </div>
            )}
        </div>
      </div>
    </section>
  );
}

// Memoize SalonCard component to prevent unnecessary re-renders
const SalonCard = memo(({ salon }: { salon: FeaturedSalon }) => {
  return (
    <Link
      href={`/salon/${salon.id}`}
      className="group block bg-card rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-border"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <Image
          src={salon.image}
          alt={salon.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover group-hover:scale-110 transition-transform duration-300"
          onError={(e) => {
            const target = e.currentTarget;
            target.srcset = "";
            target.src = "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=300&fit=crop";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      </div>
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-foreground text-base group-hover:text-primary transition-colors line-clamp-1">
              {salon.name}
            </h3>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
              {salon.location}
            </p>
          </div>
          <div className="flex items-center gap-1 bg-primary/10 px-2 py-1 rounded-lg ml-2 flex-shrink-0">
            <svg
              className="w-3 h-3 text-primary"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
            <span className="text-xs font-semibold text-primary">
              {salon.rating}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {salon.services.slice(0, 2).map((service, idx) => (
            <span
              key={idx}
              className="inline-block bg-accent text-muted-foreground text-xs px-2 py-1 rounded-full"
            >
              {service}
            </span>
          ))}
        </div>
        <div className="pt-2 border-t border-border">
          <span className="inline-block bg-primary/10 text-primary text-xs font-medium px-3 py-1 rounded-full">
            Top Rated
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Starting from</p>
            <p className="text-lg font-bold text-foreground">
              {salon.priceRange}
            </p>
          </div>
          <button className="bg-primary hover:bg-primary/85 text-primary-foreground font-semibold px-4 py-2 rounded-lg text-sm transition-colors">
            Book Now
          </button>
        </div>
      </div>
    </Link>
  );
});

SalonCard.displayName = "SalonCard";
