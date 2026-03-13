/**
 * ============================================================================
 * DISTANCE UTILITIES - LIGHTWEIGHT & MEMOIZED
 * ============================================================================
 *
 * Performance principles:
 * 1. Pure functions for easy memoization
 * 2. Single-pass algorithms where possible
 * 3. No external API calls - all calculations client-side
 * 4. Configurable thresholds for flexibility
 */

// ============================================================================
// TYPES
// ============================================================================

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface StoreWithCoordinates {
  _id?: string;
  id?: string;
  businessAddress?: {
    coordinates?: Coordinates;
    city?: string;
    state?: string;
  };
  location?: {
    coordinates?: Coordinates;
  };
  rating?: number;
  totalBookings?: number;
  reviewCount?: number;
  [key: string]: any; // Allow other properties
}

export interface StoreWithDistance<
  T extends StoreWithCoordinates = StoreWithCoordinates,
> {
  store: T;
  distance: number | null; // null if coordinates unavailable
}

export interface GroupedStores<
  T extends StoreWithCoordinates = StoreWithCoordinates,
> {
  nearby: T[]; // Within nearbyRadius
  recommended: T[]; // Within recommendedRadius, high-rated/popular
  remaining: T[]; // Everything else
}

// ============================================================================
// CONFIGURATION - Easily adjustable
// ============================================================================

export const DISTANCE_CONFIG = {
  // Radius thresholds in kilometers
  NEARBY_RADIUS_KM: 5,
  RECOMMENDED_RADIUS_KM: 15,
  MAX_DISPLAY_RADIUS_KM: 50,

  // Fallback radius if no nearby stores found
  FALLBACK_RADIUS_MULTIPLIERS: [2, 3, 5], // Will try 10km, 15km, 25km

  // Rating threshold for "recommended" category
  MIN_RECOMMENDED_RATING: 4.0,
  MIN_RECOMMENDED_BOOKINGS: 10,
} as const;

// ============================================================================
// HAVERSINE DISTANCE CALCULATION
// ============================================================================

/**
 * Calculate distance between two coordinates using Haversine formula
 *
 * Performance: ~0.001ms per calculation
 * Accuracy: ±0.5% for distances under 500km
 *
 * @param lat1 - Latitude of point 1
 * @param lon1 - Longitude of point 1
 * @param lat2 - Latitude of point 2
 * @param lon2 - Longitude of point 2
 * @returns Distance in kilometers
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371; // Earth's radius in kilometers

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

// ============================================================================
// STORE COORDINATE EXTRACTION
// ============================================================================

/**
 * Extract coordinates from a store object
 * Handles multiple possible coordinate locations in the data structure
 */
export function getStoreCoordinates(
  store: StoreWithCoordinates,
): Coordinates | null {
  // Try businessAddress.coordinates first
  if (
    store.businessAddress?.coordinates?.latitude &&
    store.businessAddress?.coordinates?.longitude
  ) {
    return {
      latitude: store.businessAddress.coordinates.latitude,
      longitude: store.businessAddress.coordinates.longitude,
    };
  }

  // Fallback to location.coordinates
  if (
    store.location?.coordinates?.latitude &&
    store.location?.coordinates?.longitude
  ) {
    return {
      latitude: store.location.coordinates.latitude,
      longitude: store.location.coordinates.longitude,
    };
  }

  return null;
}

// ============================================================================
// DISTANCE CALCULATION FOR STORES
// ============================================================================

/**
 * Calculate distances for an array of stores from user location
 *
 * Performance: Single pass O(n)
 *
 * @param stores - Array of store objects
 * @param userLat - User's latitude
 * @param userLng - User's longitude
 * @returns Array of stores with calculated distances
 */
export function calculateStoreDistances<T extends StoreWithCoordinates>(
  stores: T[],
  userLat: number,
  userLng: number,
): StoreWithDistance<T>[] {
  return stores.map((store) => {
    const coords = getStoreCoordinates(store);

    if (!coords) {
      return { store, distance: null };
    }

    const distance = calculateDistance(
      userLat,
      userLng,
      coords.latitude,
      coords.longitude,
    );

    return { store, distance };
  });
}

// ============================================================================
// SORTING FUNCTIONS
// ============================================================================

/**
 * Sort stores by distance (nearest first)
 * Stores without coordinates are placed at the end
 *
 * Performance: O(n log n)
 */
export function sortByDistance<T extends StoreWithCoordinates>(
  storesWithDistance: StoreWithDistance<T>[],
): StoreWithDistance<T>[] {
  return [...storesWithDistance].sort((a, b) => {
    // Null distances go to the end
    if (a.distance === null && b.distance === null) return 0;
    if (a.distance === null) return 1;
    if (b.distance === null) return -1;
    return a.distance - b.distance;
  });
}

/**
 * Sort stores by distance and return just the store objects
 * Convenience function for components that don't need distance values
 */
export function sortStoresByDistance<T extends StoreWithCoordinates>(
  stores: T[],
  userLat: number,
  userLng: number,
): T[] {
  const withDistances = calculateStoreDistances(stores, userLat, userLng);
  const sorted = sortByDistance(withDistances);
  return sorted.map((item) => item.store);
}

// ============================================================================
// STORE GROUPING - Nearby, Recommended, Remaining
// ============================================================================

/**
 * Check if a store qualifies as "recommended"
 * Based on rating and popularity
 */
function isRecommendedStore(store: StoreWithCoordinates): boolean {
  const rating = store.rating ?? 0;
  const bookings = store.totalBookings ?? store.reviewCount ?? 0;

  return (
    rating >= DISTANCE_CONFIG.MIN_RECOMMENDED_RATING ||
    bookings >= DISTANCE_CONFIG.MIN_RECOMMENDED_BOOKINGS
  );
}

/**
 * Group stores into nearby, recommended, and remaining categories
 *
 * Performance: Single pass O(n)
 *
 * @param stores - Array of store objects
 * @param userLat - User's latitude
 * @param userLng - User's longitude
 * @param options - Optional custom radius configuration
 * @returns Grouped stores object
 */
export function groupStoresByProximity<T extends StoreWithCoordinates>(
  stores: T[],
  userLat: number,
  userLng: number,
  options?: {
    nearbyRadius?: number;
    recommendedRadius?: number;
  },
): GroupedStores<T> {
  const nearbyRadius =
    options?.nearbyRadius ?? DISTANCE_CONFIG.NEARBY_RADIUS_KM;
  const recommendedRadius =
    options?.recommendedRadius ?? DISTANCE_CONFIG.RECOMMENDED_RADIUS_KM;

  const nearby: T[] = [];
  const recommended: T[] = [];
  const remaining: T[] = [];

  // Calculate distances and categorize in single pass
  for (const store of stores) {
    const coords = getStoreCoordinates(store);

    if (!coords) {
      // No coordinates - add to remaining
      remaining.push(store);
      continue;
    }

    const distance = calculateDistance(
      userLat,
      userLng,
      coords.latitude,
      coords.longitude,
    );

    if (distance <= nearbyRadius) {
      nearby.push(store);
    } else if (distance <= recommendedRadius && isRecommendedStore(store)) {
      recommended.push(store);
    } else {
      remaining.push(store);
    }
  }

  // Sort each group by distance
  const sortGroup = (group: T[]): T[] => {
    if (group.length <= 1) return group;
    return sortStoresByDistance(group, userLat, userLng);
  };

  return {
    nearby: sortGroup(nearby),
    recommended: sortGroup(recommended),
    remaining: sortGroup(remaining),
  };
}

/**
 * Expand radius if no nearby stores found
 * Returns stores with expanded "nearby" definition
 */
export function expandRadiusIfEmpty<T extends StoreWithCoordinates>(
  stores: T[],
  userLat: number,
  userLng: number,
  initialRadius: number = DISTANCE_CONFIG.NEARBY_RADIUS_KM,
): { stores: T[]; effectiveRadius: number } {
  let currentRadius = initialRadius;

  for (const multiplier of DISTANCE_CONFIG.FALLBACK_RADIUS_MULTIPLIERS) {
    const withinRadius = stores.filter((store) => {
      const coords = getStoreCoordinates(store);
      if (!coords) return false;

      const distance = calculateDistance(
        userLat,
        userLng,
        coords.latitude,
        coords.longitude,
      );

      return distance <= currentRadius;
    });

    if (withinRadius.length > 0) {
      return {
        stores: sortStoresByDistance(withinRadius, userLat, userLng),
        effectiveRadius: currentRadius,
      };
    }

    currentRadius = initialRadius * multiplier;
  }

  // No stores found even with expanded radius - return all sorted
  return {
    stores: sortStoresByDistance(stores, userLat, userLng),
    effectiveRadius: currentRadius,
  };
}

// ============================================================================
// SEARCH BOOST - Boost nearby stores in search results
// ============================================================================

/**
 * Boost nearby stores in search results without hiding far stores
 *
 * Algorithm:
 * 1. Keep original search ranking for relevance
 * 2. Add distance-based boost score
 * 3. Re-sort by combined score
 *
 * @param stores - Search results
 * @param userLat - User's latitude
 * @param userLng - User's longitude
 * @param boostStrength - How much to boost nearby stores (0-1)
 */
export function boostNearbyInSearch<T extends StoreWithCoordinates>(
  stores: T[],
  userLat: number | null,
  userLng: number | null,
  boostStrength: number = 0.3,
): T[] {
  // No location - return original order
  if (userLat === null || userLng === null) {
    return stores;
  }

  // Calculate scores
  const withScores = stores.map((store, originalIndex) => {
    const coords = getStoreCoordinates(store);

    // Base score from original position (relevance)
    const relevanceScore = 1 - originalIndex / stores.length;

    if (!coords) {
      return { store, score: relevanceScore };
    }

    const distance = calculateDistance(
      userLat,
      userLng,
      coords.latitude,
      coords.longitude,
    );

    // Distance score: 1 for 0km, decreasing with distance
    // Uses exponential decay for natural feel
    const distanceScore = Math.exp(
      -distance / DISTANCE_CONFIG.RECOMMENDED_RADIUS_KM,
    );

    // Combined score
    const combinedScore =
      relevanceScore * (1 - boostStrength) + distanceScore * boostStrength;

    return { store, score: combinedScore };
  });

  // Sort by combined score (descending)
  withScores.sort((a, b) => b.score - a.score);

  return withScores.map((item) => item.store);
}

// ============================================================================
// MEMOIZATION HELPERS
// ============================================================================

/**
 * Create a memoized version of store distance calculation
 * Uses a simple cache key based on store count and user location
 */
export function createDistanceCache() {
  const cache = new Map<string, any>();

  function getCacheKey(
    storeCount: number,
    userLat: number,
    userLng: number,
  ): string {
    // Round coordinates to prevent cache misses from minor GPS drift
    return `${storeCount}_${userLat.toFixed(3)}_${userLng.toFixed(3)}`;
  }

  return {
    get<T>(
      storeCount: number,
      userLat: number,
      userLng: number,
    ): T | undefined {
      return cache.get(getCacheKey(storeCount, userLat, userLng));
    },

    set<T>(
      storeCount: number,
      userLat: number,
      userLng: number,
      value: T,
    ): void {
      // Limit cache size to prevent memory leaks
      if (cache.size > 50) {
        const firstKey = cache.keys().next().value;
        if (firstKey) cache.delete(firstKey);
      }
      cache.set(getCacheKey(storeCount, userLat, userLng), value);
    },

    clear(): void {
      cache.clear();
    },
  };
}

// Global cache instance for reuse across components
export const globalDistanceCache = createDistanceCache();
