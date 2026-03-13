
"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { Route } from "next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Menu,
  User,
  LogOut,
  UserCircle,
  MapPin,
  ChevronDown,
  Loader2,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { NotificationBell } from "@/components/notifications";
import { useState, useEffect } from "react";

// Cache for reverse geocoded location names to avoid repeated API calls
const locationNameCache = new Map<
  string,
  { name: string; timestamp: number }
>();
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

// Safely format numeric coordinate values
const safeFixed = (val: unknown, digits = 2) => {
  const n = Number(val);
  return Number.isFinite(n) ? n.toFixed(digits) : "nan";
};
interface SimpleHeaderProps {
  className?: string;
  style?: React.CSSProperties;
}

export function SimpleHeader({ className, style }: SimpleHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { settings } = useSiteSettings();

  // Safely access useAuth with fallback
  let user = null;
  let signOut = async () => {};
  let loading = false;

  try {
    const auth = useAuth();
    user = auth.user;
    signOut = auth.signOut;
    loading = auth.loading;
  } catch (error) {
    // AuthProvider not available yet
    console.warn("AuthProvider not available in SimpleHeader");
  }

  // Use centralized location context (avoids duplicate location requests)
  let location = null;
  let hasLocation = false;
  let status: "idle" | "loading" = "idle";
  let requestLocation = () => {};

  try {
    const locationContext = useUserLocation();
    location = locationContext.location;
    hasLocation = Boolean(location);
    status = locationContext.isLoading ? "loading" : "idle";
    requestLocation = locationContext.requestLocation;
  } catch (error) {
    // UserLocationProvider not available yet
    console.warn("UserLocationProvider not available in SimpleHeader");
  }

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState("Select Location");
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const isSalonsPage = pathname === "/salons";

  // Sync search query with URL parameter when on salons page
  useEffect(() => {
    if (isSalonsPage) {
      const urlQuery = searchParams.get("q");
      if (urlQuery !== null) {
        setSearchQuery(urlQuery);
      }
    }
  }, [isSalonsPage, searchParams]);

  const locations = [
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
    "Chandigarh, Punjab",
    "Kochi, Kerala",
    "Goa",
    "Indore, Madhya Pradesh",
    "Bhopal, Madhya Pradesh",
  ];

  // Reverse geocode coordinates to get city name using our own API
  // This avoids CORS issues and provides better reliability with fallback APIs
  const reverseGeocode = async (
    lat: number,
    lng: number,
  ): Promise<string | null> => {
    // Create cache key from rounded coordinates
    const cacheKey = `${safeFixed(lat, 2)},${safeFixed(lng, 2)}`;

    // Check client-side cache first
    const cached = locationNameCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.warn("[Header] Using cached location name:", cached.name);
      return cached.name;
    }

    try {
      // Use our own API route (avoids CORS, has fallback APIs)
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
        console.warn(
          "Reverse geocoding API returned non-OK status:",
          response.status,
        );
        return null;
      }

      const result = await response.json();

      if (result.success && result.data?.locationName) {
        const locationName = result.data.locationName;

        // Cache the result on client side too
        locationNameCache.set(cacheKey, {
          name: locationName,
          timestamp: Date.now(),
        });

        return locationName;
      }

      return null;
    } catch (error: any) {
      console.warn("Reverse geocoding error:", error.message || error);
      return null;
    }
  };

  // Get user's current location using browser Geolocation API directly
  // This provides immediate feedback instead of waiting for context updates
  const detectLocation = async () => {
    setIsLoadingLocation(true);
    setSelectedLocation("Detecting...");

    // Check if geolocation is supported
    if (typeof window === "undefined" || !navigator.geolocation) {
      console.warn("[Header] Geolocation not supported");
      setSelectedLocation("Location unavailable");
      setIsLoadingLocation(false);
      return;
    }

    try {
      // Get location directly from browser
      const position = await new Promise<GeolocationPosition>(
        (resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false, // Faster
            timeout: 10000,
            maximumAge: 300000, // 5 min cache
          });
        },
      );

      const { latitude, longitude } = position.coords;
      console.warn("[Header] Got coordinates:", latitude, longitude);

      // Try to get a readable location name
      setIsReverseGeocoding(true);
      setSelectedLocation("Getting location name...");

      try {
        const locationName = await reverseGeocode(latitude, longitude);
        console.warn("[Header] Reverse geocode result:", locationName);

        if (locationName) {
          setSelectedLocation(locationName);
        } else {
          // Fallback: Show coordinates
          setSelectedLocation(
            `${safeFixed(latitude, 2)}°, ${safeFixed(longitude, 2)}°`,
          );
        }
      } catch (geocodeError) {
        console.warn("Geocoding failed:", geocodeError);
        setSelectedLocation(
          `${safeFixed(latitude, 2)}°, ${safeFixed(longitude, 2)}°`,
        );
      } finally {
        setIsReverseGeocoding(false);
      }
    } catch (error: any) {
      console.warn("[Header] Geolocation error:", error);

      if (error.code === 1) {
        setSelectedLocation("Permission denied");
      } else if (error.code === 2) {
        setSelectedLocation("Location unavailable");
      } else if (error.code === 3) {
        setSelectedLocation("Location timeout");
      } else {
        setSelectedLocation("Select Location");
      }
    } finally {
      setIsLoadingLocation(false);
    }
  };

  // Auto-update location display when centralized location becomes available (lazy load)
  useEffect(() => {
    // Only run after component is mounted to avoid hydration mismatch
    if (!mounted) return;

    if (location && hasLocation && selectedLocation === "Select Location") {
      const updateLocationDisplay = async () => {
        setIsReverseGeocoding(true);
        try {
          const locationName = await reverseGeocode(
            location.latitude,
            location.longitude,
          );
          if (locationName) {
            setSelectedLocation(locationName);
          }
        } catch (error) {
          // Silently fail - user can click to detect manually
        } finally {
          setIsReverseGeocoding(false);
        }
      };
      updateLocationDisplay();
    }
  }, [location, hasLocation, mounted]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSignOut = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
      router.push("/" as Route);
    } catch (error) {
      console.error("Sign out error:", error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Get user initials for avatar
  const getUserInitials = () => {
    if (!user) return "";
    const firstInitial = user.firstName?.charAt(0).toUpperCase() || "";
    const lastInitial = user.lastName?.charAt(0).toUpperCase() || "";
    return (
      firstInitial + lastInitial || user.email?.charAt(0).toUpperCase() || "U"
    );
  };

  const getUserDisplayName = () => {
    if (!user) return "";
    if (user.firstName && user.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user.firstName) return user.firstName;
    return user.email?.split("@")[0] || "User";
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(
        `/salons?q=${encodeURIComponent(searchQuery.trim())}` as Route,
      );
    } else {
      // If search is empty, show all salons
      router.push("/salons" as Route);
    }
  };

  // Clear search when input is cleared (reset to show all salons)
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);

    // Only clear search when user explicitly clears and presses enter or clicks search
    // Don't auto-navigate on empty input to avoid interfering with URL-based searches
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-50 bg-background border-b border-border transition-all duration-200",
        className,
      )}
      style={style}
      suppressHydrationWarning
    >
      <div className="w-full px-4 lg:px-8 py-2.5" suppressHydrationWarning>
        <div
          className="flex items-center justify-between gap-4"
          suppressHydrationWarning
        >
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 hover:opacity-80 transition-opacity flex-shrink-0"
          >
            <div className="w-7 h-7 flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                className="w-6 h-6 text-primary"
                fill="currentColor"
              >
                <path d="M17.5 6.5C15.5 4.5 12 5 12 5s-.5 3.5 1.5 5.5c1.5 1.5 4 2 5.5.5S19.5 8.5 17.5 6.5zM6.5 17.5c2-2 5.5-1.5 5.5-1.5s.5-3.5-1.5-5.5C9 9 6.5 8.5 5 10S4.5 15.5 6.5 17.5z" />
              </svg>
            </div>
            <span className="text-lg font-bold text-foreground">
              {settings.platformName}
            </span>
          </Link>

          {/* Navigation Links - Desktop */}
          <nav className="hidden lg:flex items-center flex-shrink-0">
            <div className="flex items-center gap-6">
              <Link
                href="/salons"
                className="text-foreground/70 hover:text-foreground font-medium transition-colors text-sm whitespace-nowrap"
              >
                Services
              </Link>
              <Link
                href="/offers"
                className="text-foreground/70 hover:text-foreground font-medium transition-colors text-sm whitespace-nowrap"
              >
                Deals
              </Link>
              <Link
                href="/become-partner"
                className="text-foreground/70 hover:text-foreground font-medium transition-colors text-sm whitespace-nowrap"
              >
                Partner with us
              </Link>
              {mounted && !user && (
                <Link
                  href="/signin"
                  className="text-foreground/70 hover:text-foreground font-medium transition-colors text-sm whitespace-nowrap"
                >
                  Login
                </Link>
              )}
            </div>
          </nav>

          {/* Search Box - Only on Salons Page */}
          {isSalonsPage && (
            <form
              onSubmit={handleSearch}
              className="hidden lg:flex items-center flex-1 max-w-md mx-4"
            >
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search salons, services..."
                  value={searchQuery}
                  onChange={handleSearchChange}
                  className="pl-9 pr-4 py-2 rounded-full border-border bg-accent hover:bg-accent/80 focus:bg-background focus:border-primary focus:ring-primary transition-colors placeholder:text-muted-foreground"
                />
              </div>
            </form>
          )}

          {/* Right Menu */}
          <div className="flex items-center gap-2 relative z-50 flex-shrink-0">
            {/* Notifications Bell */}
            {mounted && user && <NotificationBell />}

            {/* Sign Up Button - Desktop */}
            {mounted && !user && (
              <Button
                size="sm"
                className="hidden lg:flex bg-primary hover:bg-primary/85 text-primary-foreground rounded-full px-5 py-2 font-semibold text-sm shadow-sm"
                onClick={() => router.push("/signup" as Route)}
              >
                Sign Up
              </Button>
            )}

            {/* Mobile Sign Up Button */}
            {mounted && !user && (
              <Button
                size="sm"
                className="lg:hidden bg-primary hover:bg-primary/85 text-primary-foreground rounded-full px-4 py-2 font-semibold text-sm shadow-sm"
                onClick={() => router.push("/signup" as Route)}
              >
                Sign Up
              </Button>
            )}

            {/* User Menu */}
            <div className="flex items-center">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8 rounded-full hover:bg-accent"
                  >
                    <Menu className="h-5 w-5 text-foreground/70" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  side="bottom"
                  sideOffset={8}
                  className="w-64 p-0 rounded-xl border border-border shadow-xl z-50 bg-background"
                  suppressHydrationWarning
                >
                  <div className="py-2" suppressHydrationWarning>
                    {mounted && user && (
                      <>
                        <div className="px-4 py-3 border-b border-border">
                          <p className="font-semibold text-foreground">
                            {getUserDisplayName()}
                          </p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                          <p className="text-xs text-primary mt-1 capitalize">
                            {user.userType} Account
                          </p>
                        </div>
                        <button
                          onClick={() => router.push("/account" as Route)}
                          className="w-full text-left px-4 py-2.5 hover:bg-accent transition-colors text-sm text-foreground flex items-center gap-2"
                        >
                          <UserCircle className="h-4 w-4" />
                          My Account
                        </button>
                        <button
                          onClick={() => router.push("/bookings" as Route)}
                          className="w-full text-left px-4 py-2.5 hover:bg-accent transition-colors text-sm text-foreground"
                        >
                          My bookings
                        </button>
                        <button
                          onClick={() => router.push("/favorites" as Route)}
                          className="w-full text-left px-4 py-2.5 hover:bg-accent transition-colors text-sm text-foreground"
                        >
                          My Favorites
                        </button>
                        {user.userType === "vendor" && (
                          <button
                            onClick={() =>
                              router.push("/vendor-dashboard" as Route)
                            }
                            className="w-full text-left px-4 py-2.5 hover:bg-accent transition-colors text-sm text-primary font-medium"
                          >
                            Vendor Dashboard
                          </button>
                        )}
                        {user.userType === "admin" && (
                          <button
                            onClick={() => router.push("/admin" as Route)}
                            className="w-full text-left px-4 py-2.5 hover:bg-accent transition-colors text-sm text-primary font-medium"
                          >
                            Admin Panel
                          </button>
                        )}
                        <div className="my-1 border-t border-border" />
                      </>
                    )}
                    {mounted && !user && (
                      <>
                        <button
                          onClick={() => router.push("/about" as Route)}
                          className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground"
                        >
                          Help Centre
                        </button>
                        <div className="my-1 border-t border-border" />
                      </>
                    )}
                    <button
                      onClick={() => router.push("/become-partner" as Route)}
                      className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground"
                    >
                      Become a host
                      <div className="text-xs text-muted-foreground">
                        Start hosting and earn income
                      </div>
                    </button>
                    {/* <button
                      onClick={() => router.push("/membership" as Route)}
                      className="w-full text-left px-4 py-2 hover:bg-gray-50 transition-colors text-sm text-gray-700"
                    >
                      Membership
                    </button> */}
                    <div className="my-1 border-t border-border" />
                    {mounted && user ? (
                      <button
                        onClick={handleSignOut}
                        disabled={isLoggingOut}
                        className="w-full text-left px-4 py-2 hover:bg-red-50 transition-colors text-sm text-red-600 font-medium flex items-center gap-2 disabled:opacity-50"
                      >
                        <LogOut className="h-4 w-4" />
                        {isLoggingOut ? "Logging out..." : "Log out"}
                      </button>
                    ) : (
                      <button
                        onClick={() => router.push("/signin" as Route)}
                        className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground font-medium"
                      >
                        Log in or sign up
                      </button>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
              {mounted && user && (
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "w-8 h-8 rounded-full ml-1 transition-all bg-primary hover:bg-primary/85",
                  )}
                  onClick={() => router.push("/account" as Route)}
                  title={getUserDisplayName()}
                >
                  <span className="text-primary-foreground text-xs font-bold">
                    {getUserInitials()}
                  </span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
