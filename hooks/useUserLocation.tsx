"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";

/**
 * ============================================================================
 * USER LOCATION CONTEXT - PERFORMANCE-FIRST IMPLEMENTATION
 * ============================================================================
 *
 * Design principles (Zomato/Swiggy style):
 * 1. NEVER block initial render - location is fetched AFTER first paint
 * 2. Cache aggressively - localStorage + memory cache
 * 3. Request location only ONCE per session
 * 4. Silent updates - don't show loading states for location
 * 5. Graceful fallbacks - app works perfectly without location
 */

// ============================================================================
// TYPES
// ============================================================================

export interface UserLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: number;
}

export interface UserLocationState {
  location: UserLocation | null;
  status: "idle" | "loading" | "success" | "denied" | "unavailable" | "manual";
  error: string | null;
}

interface UserLocationContextType extends UserLocationState {
  /** Manually trigger location fetch (only if not already fetched) */
  requestLocation: () => void;
  /** Set location manually (for fallback/manual entry) */
  setManualLocation: (lat: number, lng: number) => void;
  /** Check if location is available */
  hasLocation: boolean;
  /** Check if still loading */
  isLoading: boolean;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const STORAGE_KEY = "zynkio_user_location";
const LOCATION_MAX_AGE = 30 * 60 * 1000; // 30 minutes - location cache validity
const LOCATION_TIMEOUT = 10000; // 10 seconds timeout for geolocation
const SESSION_FLAG_KEY = "zynkio_location_requested";

// ============================================================================
// CONTEXT
// ============================================================================

const UserLocationContext = createContext<UserLocationContextType | undefined>(
  undefined,
);

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get cached location from localStorage (if still valid)
 * Performance: Sync read, happens once on mount
 */
function getCachedLocation(): UserLocation | null {
  if (typeof window === "undefined") return null;

  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (!cached) return null;

    const parsed: UserLocation = JSON.parse(cached);
    const age = Date.now() - parsed.timestamp;

    // Return cached location if still fresh
    if (age < LOCATION_MAX_AGE) {
      return parsed;
    }

    // Expired - clear it
    localStorage.removeItem(STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

/**
 * Save location to localStorage
 */
function cacheLocation(location: UserLocation): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Storage full or disabled - ignore silently
  }
}

/**
 * Check if we've already requested location this session
 * Prevents multiple permission prompts
 */
function hasRequestedThisSession(): boolean {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem(SESSION_FLAG_KEY) === "true";
}

/**
 * Mark that we've requested location this session
 */
function markSessionRequested(): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(SESSION_FLAG_KEY, "true");
}

// ============================================================================
// PROVIDER COMPONENT
// ============================================================================

export function UserLocationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // State - starts with cached location if available (instant, no loading)
  const [state, setState] = useState<UserLocationState>(() => {
    const cached = getCachedLocation();
    return {
      location: cached,
      status: cached ? "success" : "idle",
      error: null,
    };
  });

  // Ref to track if we've already initiated a request
  const requestInitiated = useRef(false);

  /**
   * Fetch location from browser Geolocation API
   * Called lazily after initial render
   */
  const fetchLocation = useCallback(() => {
    // Skip if already requested or not in browser
    if (requestInitiated.current) return;
    if (typeof window === "undefined") return;
    if (!navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        status: "unavailable",
        error: "Geolocation not supported",
      }));
      return;
    }

    // Mark as initiated to prevent duplicate requests
    requestInitiated.current = true;
    markSessionRequested();

    // Only show loading if we don't have cached location
    if (!state.location) {
      setState((prev) => ({ ...prev, status: "loading" }));
    }

    navigator.geolocation.getCurrentPosition(
      // Success callback
      (position) => {
        const newLocation: UserLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: Date.now(),
        };

        // Cache for future visits
        cacheLocation(newLocation);

        // Update state (silent update if we had cached location)
        setState({
          location: newLocation,
          status: "success",
          error: null,
        });
      },
      // Error callback
      (error) => {
        let status: UserLocationState["status"] = "unavailable";
        let errorMessage = "Failed to get location";

        switch (error.code) {
          case error.PERMISSION_DENIED:
            status = "denied";
            errorMessage = "Location permission denied";
            break;
          case error.POSITION_UNAVAILABLE:
            status = "unavailable";
            errorMessage = "Location unavailable";
            break;
          case error.TIMEOUT:
            status = "unavailable";
            errorMessage = "Location request timed out";
            break;
        }

        // Keep existing cached location if we have one
        setState((prev) => ({
          location: prev.location, // Preserve cached location
          status: prev.location ? "success" : status,
          error: prev.location ? null : errorMessage,
        }));
      },
      // Options - performance optimized
      {
        enableHighAccuracy: false, // Faster, battery-friendly
        timeout: LOCATION_TIMEOUT,
        maximumAge: LOCATION_MAX_AGE, // Accept cached position from browser
      },
    );
  }, [state.location]);

  /**
   * Request location - public API
   * Only triggers if not already fetched
   */
  const requestLocation = useCallback(() => {
    if (!requestInitiated.current && !state.location) {
      fetchLocation();
    }
  }, [fetchLocation, state.location]);

  /**
   * Set location manually (fallback for denied permissions)
   */
  const setManualLocation = useCallback((lat: number, lng: number) => {
    console.warn("[useUserLocation] Setting manual location:", { lat, lng });
    const manualLocation: UserLocation = {
      latitude: lat,
      longitude: lng,
      timestamp: Date.now(),
    };

    cacheLocation(manualLocation);

    setState({
      location: manualLocation,
      status: "manual",
      error: null,
    });
  }, []);

  /**
   * LAZY LOCATION FETCH - After initial render
   * Uses requestIdleCallback for zero impact on first paint
   */
  useEffect(() => {
    // Skip if we already have fresh location or already requested this session
    if (state.location && state.status === "success") {
      console.warn("[useUserLocation] Already have location, skipping");
      return;
    }
    if (hasRequestedThisSession() && !state.location) {
      console.warn("[useUserLocation] Already requested this session, skipping");
      return;
    }

    console.warn("[useUserLocation] Scheduling location fetch...");

    // Schedule location fetch during idle time (after render)
    const scheduleLocationFetch = () => {
      if ("requestIdleCallback" in window) {
        // Best: Use idle callback for zero impact on rendering
        (window as any).requestIdleCallback(
          () => {
            console.warn(
              "[useUserLocation] Fetching location via idle callback",
            );
            fetchLocation();
          },
          { timeout: 3000 }, // Fetch within 3 seconds even if not idle
        );
      } else {
        // Fallback: Use setTimeout to defer after render
        setTimeout(() => {
          console.warn("[useUserLocation] Fetching location via setTimeout");
          fetchLocation();
        }, 1000);
      }
    };

    scheduleLocationFetch();
  }, []); // Empty deps - run once on mount

  // Memoized context value to prevent unnecessary re-renders
  const contextValue = useMemo<UserLocationContextType>(
    () => ({
      ...state,
      requestLocation,
      setManualLocation,
      hasLocation: !!state.location,
      isLoading: state.status === "loading",
    }),
    [state, requestLocation, setManualLocation],
  );

  return (
    <UserLocationContext.Provider value={contextValue}>
      {children}
    </UserLocationContext.Provider>
  );
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook to access user location
 * @throws Error if used outside UserLocationProvider
 */
export function useUserLocation(): UserLocationContextType {
  const context = useContext(UserLocationContext);
  if (!context) {
    // During SSR, throw error
    if (typeof window === 'undefined') {
      throw new Error("useUserLocation must be used within UserLocationProvider");
    }
    // On client during hydration, return safe defaults
    console.warn("[useUserLocation] Context not available yet, using defaults");
    return {
      location: null,
      status: 'idle' as const,
      error: null,
      isLoading: false,
      hasLocation: false,
      requestLocation: () => {},
      setManualLocation: () => {},
    };
  }
  return context;
}

/**
 * Lightweight hook that only returns location (for components that don't need full API)
 * Reduces re-renders by only subscribing to location changes
 */
export function useLocationCoords(): UserLocation | null {
  const { location } = useUserLocation();
  return location;
}
