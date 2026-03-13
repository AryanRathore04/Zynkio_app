"use client";

import { memo, useMemo } from "react";
import Link from "next/link";
import { ChevronRight, MapPin, Navigation } from "lucide-react";
import { ServiceCard } from "@/components/ui/service-card";
import { useUserLocation } from "@/hooks/useUserLocation";
import {
  sortStoresByDistance,
  getStoreCoordinates,
  calculateDistance,
  DISTANCE_CONFIG,
} from "@/lib/distance-utils";

/**
 * ============================================================================
 * NEARBY SALONS SECTION - LOCATION-AWARE COMPONENT
 * ============================================================================
 *
 * Performance principles:
 * 1. Renders NOTHING during initial load (no layout shift)
 * 2. Only shows when location is available AND nearby stores exist
 * 3. Memoized sorting to prevent recalculation
 * 4. Minimal DOM - max 4 cards
 */

// ============================================================================
// TYPES
// ============================================================================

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
  // Optional coordinates (may come from server data)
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

interface NearbySalonsSectionProps {
  /** All salons from server */
  allSalons: FeaturedSalon[];
  /** Nearby radius in km (default: 10) */
  nearbyRadius?: number;
  /** Max salons to show (default: 4) */
  maxDisplay?: number;
}

// ============================================================================
// COMPONENT
// ============================================================================

export const NearbySalonsSection = memo(function NearbySalonsSection({
  allSalons,
  nearbyRadius = DISTANCE_CONFIG.RECOMMENDED_RADIUS_KM, // Default 15km
  maxDisplay = 4,
}: NearbySalonsSectionProps) {
  const { location, hasLocation, status } = useUserLocation();

  // Memoize nearby salons calculation
  const { nearbySalons, displayRadius } = useMemo(() => {
    // No location = no nearby section
    if (!location || !hasLocation) {
      return { nearbySalons: [], displayRadius: nearbyRadius };
    }

    // Filter salons with coordinates and within radius
    const withDistances: Array<{ salon: FeaturedSalon; distance: number }> = [];

    for (const salon of allSalons) {
      // Try to get coordinates from salon data
      const coords =
        salon.coordinates ||
        salon.businessAddress?.coordinates ||
        getStoreCoordinates(salon as any);

      if (!coords?.latitude || !coords?.longitude) {
        continue;
      }

      const distance = calculateDistance(
        location.latitude,
        location.longitude,
        coords.latitude,
        coords.longitude,
      );

      if (distance <= nearbyRadius) {
        withDistances.push({ salon, distance });
      }
    }

    // Sort by distance (nearest first)
    withDistances.sort((a, b) => a.distance - b.distance);

    // If no nearby salons, try expanding radius
    if (withDistances.length === 0) {
      // Find the closest salons regardless of radius
      const allWithDistances: Array<{
        salon: FeaturedSalon;
        distance: number;
      }> = [];

      for (const salon of allSalons) {
        const coords =
          salon.coordinates ||
          salon.businessAddress?.coordinates ||
          getStoreCoordinates(salon as any);

        if (!coords?.latitude || !coords?.longitude) {
          continue;
        }

        const distance = calculateDistance(
          location.latitude,
          location.longitude,
          coords.latitude,
          coords.longitude,
        );

        allWithDistances.push({ salon, distance });
      }

      allWithDistances.sort((a, b) => a.distance - b.distance);

      // Take top 4 closest, but only if within 50km
      const closest = allWithDistances
        .filter(
          (item) => item.distance <= DISTANCE_CONFIG.MAX_DISPLAY_RADIUS_KM,
        )
        .slice(0, maxDisplay);

      if (closest.length > 0) {
        return {
          nearbySalons: closest.map((item) => item.salon),
          displayRadius: Math.ceil(closest[closest.length - 1].distance),
        };
      }

      return { nearbySalons: [], displayRadius: nearbyRadius };
    }

    return {
      nearbySalons: withDistances
        .slice(0, maxDisplay)
        .map((item) => item.salon),
      displayRadius: nearbyRadius,
    };
  }, [allSalons, location, hasLocation, nearbyRadius, maxDisplay]);

  // ============================================================================
  // RENDER CONDITIONS
  // ============================================================================

  // Don't render anything if:
  // 1. No location available (avoids layout shift)
  // 2. No nearby salons found
  // 3. Still loading (user hasn't granted permission yet)
  if (!hasLocation || nearbySalons.length === 0) {
    return null;
  }

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <section className="py-8 bg-gradient-to-r from-primary/5 to-primary/10 border-t border-primary/20">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Navigation className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-bold text-foreground">Near You</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              {nearbySalons.length} salon{nearbySalons.length !== 1 ? "s" : ""}{" "}
              within {displayRadius}km of your location
            </p>
          </div>
          <Link
            href={`/salons?nearby=1&lat=${location?.latitude}&lng=${location?.longitude}`}
            className="flex items-center gap-2 text-primary hover:text-primary/85 transition-colors"
          >
            <span className="text-sm font-semibold">See all nearby</span>
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {nearbySalons.map((salon, index) => (
            <ServiceCard
              key={`nearby-${salon.id}`}
              {...salon}
              priority={index < 2} // Prioritize first 2 images
            />
          ))}
        </div>
      </div>
    </section>
  );
});

/**
 * ============================================================================
 * LOCATION PROMPT BANNER - Shown when location is denied
 * ============================================================================
 *
 * Only shows if:
 * 1. Location was explicitly denied
 * 2. User hasn't set manual location
 */
export const LocationPromptBanner = memo(function LocationPromptBanner() {
  const { status, requestLocation, setManualLocation } = useUserLocation();

  // Only show if location was denied (not on first load or loading)
  if (status !== "denied") {
    return null;
  }

  return (
    <div className="bg-amber-50 border-b border-amber-100">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MapPin className="h-5 w-5 text-amber-600 flex-shrink-0" />
            <p className="text-sm text-amber-800">
              Enable location to see salons near you
            </p>
          </div>
          <button
            onClick={() => requestLocation()}
            className="text-sm font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
          >
            Enable Location
          </button>
        </div>
      </div>
    </div>
  );
});
