"use client";

import {
  useState,
  useEffect,
  lazy,
  Suspense,
  useCallback,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MapPin, Search, Loader2, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useBehaviorTracking } from "@/hooks/useBehaviorTracking";

// Cache for reverse geocoded location names (increased TTL and size)
const locationNameCache = new Map<
  string,
  { name: string; city: string; state: string; timestamp: number }
>();
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour (increased from 30 minutes)
const MAX_CACHE_SIZE = 100; // Limit cache size

// Safely format numeric coordinate values
const safeFixed = (val: unknown, digits = 2) => {
  const n = Number(val);
  return Number.isFinite(n) ? n.toFixed(digits) : "nan";
};

// Lazy load Calendar since it's only shown on interaction
const Calendar = lazy(() =>
  import("@/components/ui/calendar").then((module) => ({
    default: module.Calendar,
  })),
);

export function HomeSearch() {
  const router = useRouter();
  const { location, setManualLocation } = useUserLocation();
  const { trackSearch } = useBehaviorTracking();
  const [searchQuery, setSearchQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [selectedDuration, setSelectedDuration] = useState("");
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [showLocationPopover, setShowLocationPopover] = useState(false);
  const [userHasEditedLocation, setUserHasEditedLocation] = useState(false);
  const [normalizedLocation, setNormalizedLocation] = useState<{
    city: string;
    state: string;
  } | null>(null);

  // Debounce timer ref for location updates
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const popularLocations = [
    "Mumbai, Maharashtra",
    "Delhi, NCR",
    "Bangalore, Karnataka",
    "Hyderabad, Telangana",
    "Chennai, Tamil Nadu",
    "Kolkata, West Bengal",
    "Pune, Maharashtra",
    "Ahmedabad, Gujarat",
    "Jaipur, Rajasthan",
    "Lucknow, Uttar Pradesh",
  ];

  // Sync search bar with auto-detected location (debounced, only if user hasn't manually edited)
  useEffect(() => {
    if (location?.latitude && location?.longitude && !userHasEditedLocation) {
      // Clear existing debounce timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Debounce the reverse geocode call by 400ms
      debounceTimerRef.current = setTimeout(() => {
        reverseGeocode(location.latitude, location.longitude).then((result) => {
          if (result?.locationName && !userHasEditedLocation) {
            setLocationQuery(result.locationName);
            // Store normalized city/state for smart search
            if (result.city || result.state) {
              setNormalizedLocation({
                city: result.city || "",
                state: result.state || "",
              });
            }
          } else if (!result?.locationName && !userHasEditedLocation) {
            // Location detected but outside service area (not India)
            console.warn("Location outside service area:", result);
            setLocationQuery(""); // Keep empty, let user type manually
          }
        });
      }, 400); // 400ms debounce delay
    }

    // Cleanup debounce timer on unmount
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [location?.latitude, location?.longitude, userHasEditedLocation]);

  // Reverse geocode coordinates to get normalized city/state with improved caching
  const reverseGeocode = async (
    lat: number,
    lng: number,
  ): Promise<{
    locationName: string;
    city: string;
    state: string;
  } | null> => {
    // Create cache key with 2 decimal precision (approx. 1km accuracy)
    const cacheKey = `${safeFixed(lat, 2)},${safeFixed(lng, 2)}`;

    // Check cache first
    const cached = locationNameCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.warn("[HomeSearch] Using cached location:", cached.name);
      return {
        locationName: cached.name,
        city: cached.city,
        state: cached.state,
      };
    }

    try {
      console.warn("[HomeSearch] Fetching reverse geocode for:", { lat, lng });
      const response = await fetch(
        `/api/geocoding/reverse?lat=${lat}&lng=${lng}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        return null;
      }

      const result = await response.json();

      if (result.success && result.data?.locationName) {
        const locationName = result.data.locationName;
        const city = result.data.city || "";
        const state = result.data.state || "";

        // Store in cache with full data
        locationNameCache.set(cacheKey, {
          name: locationName,
          city,
          state,
          timestamp: Date.now(),
        });

        // Limit cache size to prevent memory issues
        if (locationNameCache.size > MAX_CACHE_SIZE) {
          const firstKey = locationNameCache.keys().next().value;
          if (firstKey) locationNameCache.delete(firstKey);
        }

        console.warn("[HomeSearch] Cached location:", { locationName, city, state });
        return { locationName, city, state };
      }

      return null;
    } catch (error) {
      console.warn("Reverse geocoding error:", error);
      return null;
    }
  };

  // Detect user's current location
  const detectLocation = async () => {
    setIsDetectingLocation(true);

    if (typeof window === "undefined" || !navigator.geolocation) {
      setLocationQuery("Location unavailable");
      setIsDetectingLocation(false);
      return;
    }

    try {
      const position = await new Promise<GeolocationPosition>(
        (resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 300000,
          });
        },
      );

      const { latitude, longitude } = position.coords;

      // Update global location context so homepage lists re-filter immediately
      setManualLocation(latitude, longitude);

      try {
        const result = await reverseGeocode(latitude, longitude);
        if (result?.locationName) {
          setLocationQuery(result.locationName);
          // Store normalized city/state
          if (result.city || result.state) {
            setNormalizedLocation({
              city: result.city,
              state: result.state,
            });
          }
          // User triggered this, so mark as edited to prevent auto-refill
          setUserHasEditedLocation(true);
        } else {
          setLocationQuery(
            `${safeFixed(latitude, 2)}°, ${safeFixed(longitude, 2)}°`,
          );
          setUserHasEditedLocation(true);
        }
      } catch (geocodeError) {
        setLocationQuery(
          `${safeFixed(latitude, 2)}°, ${safeFixed(longitude, 2)}°`,
        );
        setUserHasEditedLocation(true);
      }

      // Store coordinates in session storage for immediate use
      sessionStorage.setItem("userLat", latitude.toString());
      sessionStorage.setItem("userLng", longitude.toString());
    } catch (error: any) {
      if (error.code === 1) {
        setLocationQuery("Permission denied");
      } else if (error.code === 2) {
        setLocationQuery("Location unavailable");
      } else {
        setLocationQuery("Location timeout");
      }
    } finally {
      setIsDetectingLocation(false);
      setShowLocationPopover(false);
    }
  };

  const handleSearch = async () => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (locationQuery.trim()) params.set("location", locationQuery.trim());
    if (selectedService && selectedService !== "all")
      params.set("services", selectedService);
    if (preferredDate) params.set("date", preferredDate);
    if (selectedDuration && selectedDuration !== "any")
      params.set("duration", selectedDuration);

    // If location is specified, geocode it to get coordinates for precise filtering
    if (locationQuery.trim()) {
      try {
        const response = await fetch("/api/geocoding", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address: locationQuery.trim() }),
        });

        const data = await response.json();
        if (data.success && data.data?.coordinates) {
          // Push coords into location context so other components refresh
          setManualLocation(
            data.data.coordinates.latitude,
            data.data.coordinates.longitude,
          );
          params.set("lat", data.data.coordinates.latitude.toString());
          params.set("lng", data.data.coordinates.longitude.toString());
          params.set("useLocation", "1"); // Flag to indicate location-based search
        }
      } catch (error) {
        console.warn("Geocoding failed, searching without coordinates:", error);
      }
    }

    const queryString = params.toString();
    const url = queryString ? `/salons?${queryString}` : "/salons";

    // Track search for recommendation engine
    trackSearch(
      searchQuery.trim(),
      {
        ...(selectedService && selectedService !== "all" ? { service: selectedService } : {}),
        ...(locationQuery.trim() ? { location: locationQuery.trim() } : {}),
      }
    );

    router.push(url as Route);
  };

  return (
    <>
      {/* Desktop Search Card */}
      <div className="hidden md:block bg-white rounded-full shadow-2xl border border-border overflow-visible">
        <div className="flex items-center h-16">
          {/* Location Field */}
          <Popover
            open={showLocationPopover}
            onOpenChange={setShowLocationPopover}
          >
            <PopoverTrigger asChild>
              <div className="flex items-center flex-1 px-6 h-full border-r border-border cursor-pointer hover:bg-accent transition-colors">
                <div className="flex items-center gap-3 w-full">
                  <div className="flex-shrink-0">
                    {isDetectingLocation ? (
                      <Loader2 className="w-5 h-5 text-primary animate-spin" />
                    ) : (
                      <MapPin className="w-5 h-5 text-primary" />
                    )}
                  </div>
                  <div className="flex-1">
                    <label
                      htmlFor="home-search-location"
                      className="block text-[10px] font-semibold text-muted-foreground uppercase tracking-wide"
                    >
                      Location
                    </label>
                    <Input
                      id="home-search-location"
                      type="text"
                      placeholder="Where are you?"
                      value={locationQuery}
                      onChange={(e) => {
                        setLocationQuery(e.target.value);
                        setUserHasEditedLocation(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSearch();
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowLocationPopover(true);
                      }}
                      className="w-full h-6 px-0 text-sm font-medium border-0 bg-transparent focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground placeholder:font-normal"
                    />
                  </div>
                </div>
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-2" align="start">
              <div className="space-y-1">
                {/* Use Current Location button */}
                <button
                  onClick={detectLocation}
                  disabled={isDetectingLocation}
                  className="w-full text-left px-3 py-2.5 text-sm rounded-md transition-colors text-primary hover:bg-primary/10 font-medium flex items-center gap-2"
                >
                  {isDetectingLocation ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Navigation className="w-4 h-4" />
                  )}
                  {isDetectingLocation
                    ? "Detecting..."
                    : "Use Current Location"}
                </button>
                <div className="border-t border-border my-2" />
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-3 py-1">
                  Popular Locations
                </div>
                {popularLocations.map((location) => (
                  <button
                    key={location}
                    onClick={() => {
                      setLocationQuery(location);
                      setUserHasEditedLocation(true);
                      setShowLocationPopover(false);
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 text-sm rounded-md transition-colors",
                      locationQuery === location
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-foreground hover:bg-accent",
                    )}
                  >
                    {location}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* Service Field */}
          <div className="flex items-center flex-1 px-6 h-full">
            <div className="flex items-center gap-3 w-full">
              <div className="flex-shrink-0">
                <Search className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <label
                  htmlFor="home-search-service"
                  className="block text-[10px] font-semibold text-muted-foreground uppercase tracking-wide"
                >
                  Service
                </label>
                <Input
                  id="home-search-service"
                  type="text"
                  placeholder="Massage, Haircut, Manicure..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearch();
                    }
                  }}
                  className="w-full h-6 px-0 text-sm font-medium border-0 bg-transparent focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground placeholder:font-normal"
                />
              </div>
            </div>
          </div>

          {/* Search Button */}
          <div className="pr-2">
            <Button
              className="h-12 px-6 bg-primary hover:bg-primary/85 text-primary-foreground text-sm font-semibold rounded-full shadow-md hover:shadow-lg transition-all flex items-center gap-2"
              onClick={handleSearch}
            >
              <Search className="w-4 h-4" />
              Search
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Search Card */}
      <div className="md:hidden bg-white rounded-2xl shadow-xl border border-border overflow-hidden">
        {/* Location Field */}
        <div className="flex items-center px-4 py-4 border-b border-border">
          {isDetectingLocation ? (
            <Loader2 className="w-5 h-5 text-primary animate-spin mr-3 flex-shrink-0" />
          ) : (
            <MapPin className="w-5 h-5 text-muted-foreground mr-3 flex-shrink-0" />
          )}
          <Input
            type="text"
            placeholder="City or Zip Code"
            aria-label="Search location"
            value={locationQuery}
            onChange={(e) => {
              setLocationQuery(e.target.value);
              setUserHasEditedLocation(true);
            }}
            className="flex-1 h-8 px-0 text-base border-0 bg-transparent focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground"
          />
          <button
            onClick={detectLocation}
            disabled={isDetectingLocation}
            className="ml-2 p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors disabled:opacity-50"
            title="Use current location"
            aria-label="Use current location"
          >
            <Navigation className="w-5 h-5" />
          </button>
        </div>

        {/* Service Field */}
        <div className="flex items-center px-4 py-4 border-b border-border">
          <Search className="w-5 h-5 text-muted-foreground mr-3 flex-shrink-0" />
          <Input
            type="text"
            placeholder="Treatment or Venue"
            aria-label="Search service or treatment"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            className="flex-1 h-8 px-0 text-base border-0 bg-transparent focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground"
          />
        </div>

        {/* Search Button */}
        <div className="p-4">
          <Button
            className="w-full h-12 bg-primary hover:bg-primary/85 text-primary-foreground text-base font-semibold rounded-xl shadow-md hover:shadow-lg transition-all"
            onClick={handleSearch}
          >
            Search
          </Button>
        </div>
      </div>
    </>
  );
}
