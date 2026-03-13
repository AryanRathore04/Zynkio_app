"use client";

import { useMemo, useRef } from "react";
import { useUserLocation, type UserLocation } from "./useUserLocation";
import {
  groupStoresByProximity,
  sortStoresByDistance,
  boostNearbyInSearch,
  expandRadiusIfEmpty,
  globalDistanceCache,
  DISTANCE_CONFIG,
  type StoreWithCoordinates,
  type GroupedStores,
} from "@/lib/distance-utils";

/**
 * ============================================================================
 * useLocationAwareStores - PERFORMANCE-OPTIMIZED HOOK
 * ============================================================================
 *
 * This hook provides location-aware store sorting and grouping with:
 * 1. Memoization to prevent recalculation on every render
 * 2. Cache-first approach for repeated calls
 * 3. Silent updates when location becomes available
 * 4. Zero impact if location is unavailable
 */

// ============================================================================
// TYPES
// ============================================================================

export interface LocationAwareStoresResult<T extends StoreWithCoordinates> {
  /** Stores sorted by distance (nearest first) - use for list views */
  sortedStores: T[];

  /** Stores grouped by proximity - use for categorized views */
  groupedStores: GroupedStores<T>;

  /** Whether user location is available */
  hasLocation: boolean;

  /** Whether location is still being fetched */
  isLoadingLocation: boolean;

  /** User's current location (if available) */
  userLocation: UserLocation | null;

  /** Original stores (unchanged) */
  originalStores: T[];
}

export interface UseLocationAwareStoresOptions {
  /** Custom nearby radius in km (default: 5) */
  nearbyRadius?: number;

  /** Custom recommended radius in km (default: 15) */
  recommendedRadius?: number;

  /** Whether to auto-expand radius if no nearby stores (default: true) */
  autoExpandRadius?: boolean;

  /** Disable location-based sorting entirely (default: false) */
  disabled?: boolean;
}

// ============================================================================
// HOOK IMPLEMENTATION
// ============================================================================

/**
 * Hook for location-aware store processing
 *
 * Performance characteristics:
 * - Memoized results - only recalculates when stores or location changes
 * - Uses global cache for repeated calls with same data
 * - Falls back gracefully when location unavailable
 *
 * @param stores - Array of store objects with coordinates
 * @param options - Configuration options
 * @returns Location-aware stores result
 */
export function useLocationAwareStores<T extends StoreWithCoordinates>(
  stores: T[],
  options: UseLocationAwareStoresOptions = {},
): LocationAwareStoresResult<T> {
  const {
    nearbyRadius = DISTANCE_CONFIG.NEARBY_RADIUS_KM,
    recommendedRadius = DISTANCE_CONFIG.RECOMMENDED_RADIUS_KM,
    autoExpandRadius = true,
    disabled = false,
  } = options;

  // Get user location from context
  const { location, isLoading, hasLocation } = useUserLocation();

  // Track previous calculation to avoid unnecessary work
  const lastCalcRef = useRef<{
    storeCount: number;
    locationHash: string;
    result: LocationAwareStoresResult<T>;
  } | null>(null);

  // Memoize the entire result
  const result = useMemo<LocationAwareStoresResult<T>>(() => {
    // Create a hash for the current state
    const locationHash = location
      ? `${location.latitude.toFixed(3)}_${location.longitude.toFixed(3)}`
      : "none";
    const storeCount = stores.length;

    // Check if we can reuse last calculation
    if (
      lastCalcRef.current &&
      lastCalcRef.current.storeCount === storeCount &&
      lastCalcRef.current.locationHash === locationHash
    ) {
      return lastCalcRef.current.result;
    }

    // No location or disabled - return original order with empty groups
    if (disabled || !location) {
      const emptyResult: LocationAwareStoresResult<T> = {
        sortedStores: stores,
        groupedStores: {
          nearby: [],
          recommended: [],
          remaining: stores,
        },
        hasLocation: false,
        isLoadingLocation: isLoading,
        userLocation: null,
        originalStores: stores,
      };

      lastCalcRef.current = {
        storeCount,
        locationHash,
        result: emptyResult,
      };

      return emptyResult;
    }

    // Check global cache first
    const cacheKey = `sorted_${storeCount}`;
    const cached = globalDistanceCache.get<LocationAwareStoresResult<T>>(
      storeCount,
      location.latitude,
      location.longitude,
    );

    if (cached && cached.originalStores === stores) {
      return cached;
    }

    // Calculate sorted stores
    const sortedStores = sortStoresByDistance(
      stores,
      location.latitude,
      location.longitude,
    );

    // Calculate grouped stores
    let groupedStores = groupStoresByProximity(
      stores,
      location.latitude,
      location.longitude,
      { nearbyRadius, recommendedRadius },
    );

    // Auto-expand radius if no nearby stores found
    if (
      autoExpandRadius &&
      groupedStores.nearby.length === 0 &&
      stores.length > 0
    ) {
      const expanded = expandRadiusIfEmpty(
        stores,
        location.latitude,
        location.longitude,
        nearbyRadius,
      );

      // Move some from remaining to nearby with expanded definition
      if (expanded.stores.length > 0) {
        const nearbyCount = Math.min(expanded.stores.length, 4); // Show at least 4 nearby
        groupedStores = {
          nearby: expanded.stores.slice(0, nearbyCount),
          recommended: groupedStores.recommended,
          remaining: expanded.stores
            .slice(nearbyCount)
            .concat(
              groupedStores.remaining.filter(
                (s) => !expanded.stores.includes(s),
              ),
            ),
        };
      }
    }

    const newResult: LocationAwareStoresResult<T> = {
      sortedStores,
      groupedStores,
      hasLocation: true,
      isLoadingLocation: false,
      userLocation: location,
      originalStores: stores,
    };

    // Cache the result
    globalDistanceCache.set(
      storeCount,
      location.latitude,
      location.longitude,
      newResult,
    );

    lastCalcRef.current = {
      storeCount,
      locationHash,
      result: newResult,
    };

    return newResult;
  }, [
    stores,
    location,
    isLoading,
    disabled,
    nearbyRadius,
    recommendedRadius,
    autoExpandRadius,
  ]);

  return result;
}

// ============================================================================
// SEARCH BOOST HOOK
// ============================================================================

/**
 * Hook for boosting nearby stores in search results
 *
 * Use this for search results to boost nearby stores
 * without hiding far-away results
 *
 * @param searchResults - Search results array
 * @param boostStrength - How much to boost nearby stores (0-1, default: 0.3)
 * @returns Boosted search results
 */
export function useLocationBoostedSearch<T extends StoreWithCoordinates>(
  searchResults: T[],
  boostStrength: number = 0.3,
): T[] {
  const { location } = useUserLocation();

  return useMemo(() => {
    if (!location || searchResults.length === 0) {
      return searchResults;
    }

    return boostNearbyInSearch(
      searchResults,
      location.latitude,
      location.longitude,
      boostStrength,
    );
  }, [searchResults, location, boostStrength]);
}

// ============================================================================
// SIMPLE DISTANCE HOOK
// ============================================================================

/**
 * Hook to get distance to a single store
 *
 * @param store - Store object with coordinates
 * @returns Distance in km (null if unavailable)
 */
export function useDistanceToStore(
  store: StoreWithCoordinates | null,
): number | null {
  const { location } = useUserLocation();

  return useMemo(() => {
    if (!location || !store) return null;

    const coords =
      store.businessAddress?.coordinates || store.location?.coordinates;

    if (!coords?.latitude || !coords?.longitude) return null;

    // Use the Haversine formula inline for single calculation
    const R = 6371;
    const dLat = ((coords.latitude - location.latitude) * Math.PI) / 180;
    const dLon = ((coords.longitude - location.longitude) * Math.PI) / 180;

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((location.latitude * Math.PI) / 180) *
        Math.cos((coords.latitude * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c * 10) / 10; // Round to 1 decimal
  }, [store, location]);
}

/**
 * Format distance for display
 */
export function formatDistance(distanceKm: number | null): string {
  if (distanceKm === null) return "";
  if (distanceKm < 1) return `${Math.round(distanceKm * 1000)}m away`;
  if (distanceKm < 10) return `${distanceKm.toFixed(1)}km away`;
  return `${Math.round(distanceKm)}km away`;
}
