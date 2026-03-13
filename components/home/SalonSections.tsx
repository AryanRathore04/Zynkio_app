"use client";

import { memo, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { ServiceCard } from "@/components/ui/service-card";
import { useUserLocation } from "@/hooks/useUserLocation";
import {
  calculateDistance,
  sortStoresByDistance,
  DISTANCE_CONFIG,
} from "@/lib/distance-utils";
import { AppScrollArea } from "@/components/ui/AppScrollArea";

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

interface CategorizedSalons {
  byLocation: { [key: string]: FeaturedSalon[] };
  byRating: { topRated: FeaturedSalon[]; trending: FeaturedSalon[] };
  byService: { [key: string]: FeaturedSalon[] };
}

interface SalonSectionsProps {
  categorizedSalons: CategorizedSalons;
}

// Memoize to prevent re-renders when parent updates
export const SalonSections = memo(function SalonSections({
  categorizedSalons,
}: SalonSectionsProps) {
  const { location, hasLocation } = useUserLocation();

  // Filter salons by location - only show salons within reasonable distance
  const locationFilteredSalons = useMemo(() => {
    if (!hasLocation || !location) {
      // No location - show all salons as before
      return categorizedSalons;
    }

    const MAX_DISTANCE = 50; // 50km max radius for homepage display

    // Helper to filter salons by distance
    const filterByDistance = (salons: FeaturedSalon[]) => {
      return salons.filter((salon) => {
        const coords = salon.coordinates || salon.businessAddress?.coordinates;
        if (!coords?.latitude || !coords?.longitude) {
          return false; // Exclude salons without coordinates
        }

        const distance = calculateDistance(
          location.latitude,
          location.longitude,
          coords.latitude,
          coords.longitude,
        );

        return distance <= MAX_DISTANCE;
      });
    };

    // Helper to sort salons by distance (nearest first)
    const sortByDistance = (salons: FeaturedSalon[]) => {
      return [...salons].sort((a, b) => {
        const coordsA = a.coordinates || a.businessAddress?.coordinates;
        const coordsB = b.coordinates || b.businessAddress?.coordinates;

        if (!coordsA?.latitude || !coordsB?.latitude) return 0;

        const distA = calculateDistance(
          location.latitude,
          location.longitude,
          coordsA.latitude,
          coordsA.longitude,
        );

        const distB = calculateDistance(
          location.latitude,
          location.longitude,
          coordsB.latitude,
          coordsB.longitude,
        );

        return distA - distB;
      });
    };

    // Filter and sort all categories
    return {
      byLocation: Object.fromEntries(
        Object.entries(categorizedSalons.byLocation).map(([city, salons]) => [
          city,
          sortByDistance(filterByDistance(salons)),
        ]),
      ),
      byRating: {
        topRated: sortByDistance(
          filterByDistance(categorizedSalons.byRating.topRated),
        ),
        trending: sortByDistance(
          filterByDistance(categorizedSalons.byRating.trending),
        ),
      },
      byService: Object.fromEntries(
        Object.entries(categorizedSalons.byService).map(([service, salons]) => [
          service,
          sortByDistance(filterByDistance(salons)),
        ]),
      ),
    };
  }, [categorizedSalons, location, hasLocation]);

  return (
    <>
      {/* Company-Serviced Section */}
      <section className="py-6 bg-secondary">
        <div className="container mx-auto px-4">
          <h2 className="text-lg font-bold text-foreground mb-4">
            Company-Serviced, It's different!
          </h2>

          <AppScrollArea
            orientation="horizontal"
            className="pb-4"
            scrollbarSize="thin"
          >
            <div className="flex gap-4">
              {locationFilteredSalons.byRating.topRated.length > 0
                ? locationFilteredSalons.byRating.topRated
                    .slice(0, 4)
                    .map((salon, idx) => (
                      <Link
                        key={`premium-${salon.id}`}
                        href={`/salon/${salon.id}`}
                        className="flex-shrink-0 w-48 bg-card rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                        prefetch={idx < 2}
                      >
                        <div className="relative h-32 bg-accent">
                          <Image
                            src={
                              salon.image ||
                              "https://images.unsplash.com/photo-1560750588-73207b1ef5b8?w=300&h=200&fit=crop"
                            }
                            alt={salon.name}
                            fill
                            loading={idx < 2 ? "eager" : "lazy"}
                            priority={idx < 2}
                            className="object-cover"
                            sizes="200px"
                            onError={(e) => {
                              const target = e.currentTarget;
                              target.srcset = "";
                              target.src = "https://images.unsplash.com/photo-1560750588-73207b1ef5b8?w=300&h=200&fit=crop";
                            }}
                          />
                          {salon.rating >= 4.5 && (
                            <div className="absolute top-2 right-2 bg-background/90 backdrop-blur-sm px-2 py-1 rounded-md text-xs font-bold text-foreground">
                              ⭐ {salon.rating}
                            </div>
                          )}
                        </div>
                        <div className="p-3">
                          <h3 className="font-bold text-foreground mb-1 truncate">
                            {salon.name}
                          </h3>
                          <p className="text-xs text-muted-foreground mb-2 truncate">
                            {salon.location}
                          </p>
                          <p className="text-sm font-semibold text-coral-600">
                            {salon.priceRange}
                          </p>
                        </div>
                      </Link>
                    ))
                : // Fallback static data
                  [
                    {
                      name: "Premium Spa",
                      subtitle: "Your friendly neighbourhood stay",
                      price: "Starting ₹999",
                      image:
                        "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=300&h=200&fit=crop",
                    },
                    {
                      name: "Luxury Salon",
                      subtitle: "Homegrown luxury hotel chain",
                      price: "Starting ₹3999",
                      image:
                        "https://images.unsplash.com/photo-1560750588-73207b1ef5b8?w=300&h=200&fit=crop",
                    },
                    {
                      name: "Elite Wellness",
                      subtitle: "Hand-picked collection of premium hotels",
                      price: "Starting ₹2499",
                      image:
                        "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=300&h=200&fit=crop",
                    },
                    {
                      name: "Royal Beauty",
                      subtitle: "Ultra-luxe hotels",
                      price: "Starting ₹5999",
                      image:
                        "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=300&h=200&fit=crop",
                    },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="flex-shrink-0 w-48 bg-card rounded-lg overflow-hidden shadow-sm"
                    >
                      <div className="relative h-32">
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          loading="lazy"
                          className="object-cover"
                          sizes="(max-width: 640px) 100vw, 200px"
                        />
                      </div>
                      <div className="p-3">
                        <h3 className="font-bold text-foreground mb-1">
                          {item.name}
                        </h3>
                        <p className="text-xs text-muted-foreground mb-2">
                          {item.subtitle}
                        </p>
                        <p className="text-sm font-semibold text-coral-600">
                          {item.price}
                        </p>
                      </div>
                    </div>
                  ))}
            </div>
          </AppScrollArea>
        </div>
      </section>

      {/* Top Rated Salons */}
      <section className="py-8 bg-background border-t border-border">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-foreground">
                ⭐ Top Rated Salons
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Highly rated by our customers (4.5+ stars)
              </p>
            </div>
            <Link
              href="/salons?sortBy=rating&sortOrder=desc"
              className="flex items-center gap-2 text-coral-500 hover:text-coral-600 transition-colors"
            >
              <span className="text-sm font-semibold">See all</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {locationFilteredSalons.byRating.topRated
              .slice(0, 4)
              .map((salon, index) => (
                <ServiceCard
                  key={`top-rated-${salon.id}`}
                  {...salon}
                  priority={index < 2}
                />
              ))}
          </div>
        </div>
      </section>

      {/* Trending Now */}
      <section className="py-8 bg-secondary">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-foreground">
                🔥 Trending Now
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Most popular salons with highest bookings
              </p>
            </div>
            <Link
              href="/salons?sortBy=popularity&sortOrder=desc"
              className="flex items-center gap-2 text-coral-500 hover:text-coral-600 transition-colors"
            >
              <span className="text-sm font-semibold">See all</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {locationFilteredSalons.byRating.trending
              .slice(0, 4)
              .map((salon, index) => (
                <ServiceCard key={`trending-${salon.id}`} {...salon} />
              ))}
          </div>
        </div>
      </section>

      {/* By Location */}
      {Object.keys(locationFilteredSalons.byLocation)
        .slice(0, 3)
        .map((city, index) => (
          <section
            key={`location-${city}`}
            className={`py-8 ${index % 2 === 0 ? "bg-background" : "bg-secondary"}`}
          >
            <div className="container mx-auto px-4">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground">
                    📍 Featured in {city}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {locationFilteredSalons.byLocation[city].length} salons
                    available
                  </p>
                </div>
                <Link
                  href={`/salons?q=${encodeURIComponent(
                    city,
                  )}&sortBy=rating&sortOrder=desc`}
                  className="flex items-center gap-2 text-coral-500 hover:text-coral-600 transition-colors"
                >
                  <span className="text-sm font-semibold">See all</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {locationFilteredSalons.byLocation[city]
                  .slice(0, 4)
                  .map((salon) => (
                    <ServiceCard key={`${city}-${salon.id}`} {...salon} />
                  ))}
              </div>
            </div>
          </section>
        ))}

      {/* By Service Type */}
      {Object.keys(categorizedSalons.byService).length > 0 && (
        <section className="py-8 bg-background border-t border-border">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl font-bold text-foreground mb-8">
              Browse by Service Type
            </h2>

            {/* Hair Care Services */}
            {categorizedSalons.byService["beauty & wellness"] && (
              <div className="mb-12">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">
                      ✂️ Hair Care & Styling
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Expert hair care services
                    </p>
                  </div>
                  <Link
                    href="/salons?services=hair"
                    className="flex items-center gap-2 text-coral-500 hover:text-coral-600 transition-colors"
                  >
                    <span className="text-sm font-semibold">See all</span>
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {categorizedSalons.byService["beauty & wellness"]
                    .slice(0, 4)
                    .map((salon) => (
                      <ServiceCard key={`hair-${salon.id}`} {...salon} />
                    ))}
                </div>
              </div>
            )}

            {/* Spa Services */}
            {categorizedSalons.byService["spa"] && (
              <div className="mb-12">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">
                      🧘‍♀️ Spa & Wellness
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Relaxation and rejuvenation
                    </p>
                  </div>
                  <Link
                    href="/salons?services=spa"
                    className="flex items-center gap-2 text-coral-500 hover:text-coral-600 transition-colors"
                  >
                    <span className="text-sm font-semibold">See all</span>
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {categorizedSalons.byService["spa"]
                    .slice(0, 4)
                    .map((salon) => (
                      <ServiceCard key={`spa-${salon.id}`} {...salon} />
                    ))}
                </div>
              </div>
            )}

            {/* Beauty Services */}
            {categorizedSalons.byService["beauty"] && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">
                      💄 Beauty & Makeup
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Professional beauty treatments
                    </p>
                  </div>
                  <Link
                    href="/salons?services=beauty"
                    className="flex items-center gap-2 text-coral-500 hover:text-coral-600 transition-colors"
                  >
                    <span className="text-sm font-semibold">See all</span>
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {categorizedSalons.byService["beauty"]
                    .slice(0, 4)
                    .map((salon) => (
                      <ServiceCard key={`beauty-${salon.id}`} {...salon} />
                    ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
});
