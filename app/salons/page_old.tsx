"use client";

import { useEffect, useState, Suspense, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AirbnbHeader } from "@/components/nav/airbnb-header";
import { BottomNav } from "@/components/nav/bottom-nav";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  Search,
  MapPin,
  SlidersHorizontal,
  X,
  ChevronDown,
  Star,
  Calendar,
  Users,
  Filter,
  Map,
  List,
  Loader2,
  Navigation,
  Heart,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { useUserLocation } from "@/hooks/useUserLocation";
import { boostNearbyInSearch } from "@/lib/distance-utils";
import { ServiceCard } from "@/components/ui/service-card";

interface Vendor {
  _id: string;
  businessName: string;
  businessType?: string;
  businessAddress?: {
    city?: string;
    state?: string;
    area?: string;
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
  location?: {
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
  rating?: number;
  totalBookings?: number;
  profileImage?: string;
  description?: string;
  services?: Array<{
    name: string;
    price: number;
    category: string;
  }>;
}

// Service categories for filtering
const serviceCategories = [
  { id: "hair", label: "Hair Styling", icon: "✂️" },
  { id: "nails", label: "Nail Care", icon: "💅" },
  { id: "facial", label: "Facial/Skincare", icon: "🧴" },
  { id: "massage", label: "Massage", icon: "💆" },
  { id: "spa", label: "Spa", icon: "🧖" },
  { id: "makeup", label: "Makeup", icon: "💄" },
  { id: "beauty", label: "Beauty", icon: "✨" },
  { id: "wellness", label: "Wellness", icon: "🧘" },
];

// Quick filters for filtering
const quickFilters = [
  { id: "verified", label: "Verified", icon: "✓" },
  { id: "available", label: "Available Today", icon: "📅" },
  { id: "topRated", label: "Top Rated", icon: "⭐" },
  { id: "newlyOpened", label: "Newly Opened", icon: "🆕" },
];

// Price range filters
const priceFilters = [
  { id: "budget", label: "Budget", range: "₹0 - ₹500" },
  { id: "moderate", label: "Moderate", range: "₹500 - ₹1500" },
  { id: "premium", label: "Premium", range: "₹1500 - ₹3000" },
  { id: "luxury", label: "Luxury", range: "₹3000+" },
];

function SalonsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [selectedPriceFilter, setSelectedPriceFilter] = useState<string>("");
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // ============================================================================
  // LOCATION-AWARE SORTING (Performance-optimized)
  // ============================================================================
  // - Fetches location lazily (doesn't block render)
  // - Memoizes sorted results to prevent re-sorting on every render
  // - Boosts nearby stores without hiding far-away results
  const { location, hasLocation } = useUserLocation();

  // Memoize location-boosted vendors to prevent recalculation
  const displayVendors = useMemo(() => {
    // No vendors or no location = return original order
    if (vendors.length === 0 || !hasLocation || !location) {
      return vendors;
    }

    // Check if this is an explicit nearby search (from URL params)
    const nearbyParam = searchParams.get("nearby");
    const isExplicitNearbySearch = nearbyParam === "1";

    // For explicit nearby search, server already sorted by distance
    // For regular search, boost nearby results without hiding far ones
    if (isExplicitNearbySearch) {
      return vendors; // Already sorted by distance on server
    }

    // Boost nearby stores in search results (0.3 = 30% weight to distance)
    return boostNearbyInSearch(
      vendors,
      location.latitude,
      location.longitude,
      0.3, // Boost strength - balances relevance with proximity
    );
  }, [vendors, location, hasLocation, searchParams]);

  // Initialize search query from URL params
  useEffect(() => {
    const queryParam = searchParams.get("q");
    if (queryParam) {
      setSearchQuery(queryParam);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchVendors();
  }, [searchParams]);

  const fetchVendors = async () => {
    try {
      setLoading(true);

      // Get search parameters from URL
      const queryParam = searchParams.get("q");
      const serviceParam = searchParams.get("service");
      const dateParam = searchParams.get("date");
      const nearbyParam = searchParams.get("nearby");
      const latParam = searchParams.get("lat");
      const lngParam = searchParams.get("lng");
      const ratingParam = searchParams.get("minRating");
      const useLocationParam = searchParams.get("useLocation");

      // Build request body with validation
      const requestBody: any = {
        limit: 20,
        sortBy: "rating",
        sortOrder: "desc",
      };

      // Add search query (can be city, state, or salon name)
      if (queryParam && queryParam.trim()) {
        requestBody.searchQuery = queryParam.trim();
      }

      // Add service filter
      if (serviceParam && serviceParam !== "all") {
        requestBody.serviceCategory = serviceParam;
      }

      // Add rating filter
      if (ratingParam) {
        const rating = parseFloat(ratingParam);
        if (!isNaN(rating) && rating >= 0 && rating <= 5) {
          requestBody.rating = rating;
        }
      }

      // Add geolocation for location-based filtering
      // Priority: 1) URL params from search, 2) nearby search params, 3) session storage
      let hasValidLocation = false;
      
      if (useLocationParam === "1" && latParam && lngParam) {
        // Location selected from search
        const lat = parseFloat(latParam);
        const lng = parseFloat(lngParam);
        if (!isNaN(lat) && !isNaN(lng)) {
          requestBody.latitude = lat;
          requestBody.longitude = lng;
          requestBody.radius = 25; // 25km radius for selected location
          hasValidLocation = true;
        }
      } else if (nearbyParam === "1" && latParam && lngParam) {
        // Nearby search
        const lat = parseFloat(latParam);
        const lng = parseFloat(lngParam);
        if (!isNaN(lat) && !isNaN(lng)) {
          requestBody.latitude = lat;
          requestBody.longitude = lng;
          requestBody.radius = 20; // 20km radius for nearby
          hasValidLocation = true;
        }
      } else if (typeof window !== 'undefined') {
        // Try to get from session storage as fallback
        const storedLat = sessionStorage.getItem('userLat');
        const storedLng = sessionStorage.getItem('userLng');
        if (storedLat && storedLng) {
          const lat = parseFloat(storedLat);
          const lng = parseFloat(storedLng);
          if (!isNaN(lat) && !isNaN(lng)) {
            requestBody.latitude = lat;
            requestBody.longitude = lng;
            requestBody.radius = 30; // 30km radius for stored location
            hasValidLocation = true;
          }
        }
      }

      const response = await fetch("/api/search/salons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data?.salons) {
          setVendors(result.data.salons);
        } else {
          console.error("Invalid API response:", result);
          setVendors([]);
        }
      } else {
        console.error("API request failed:", response.status);
        setVendors([]);
      }
    } catch (error) {
      console.error("Failed to fetch vendors:", error);
      setVendors([]);
    } finally {
      setLoading(false);
    }
  };
  const toggleFilter = (filterId: string) => {
    setSelectedFilters((prev) =>
      prev.includes(filterId)
        ? prev.filter((id) => id !== filterId)
        : [...prev, filterId],
    );
  };

  const clearAllFilters = () => {
    setSelectedFilters([]);
    setSelectedPriceFilter("");
    setSearchQuery("");
    // Clear URL parameters and refresh
    router.push("/salons" as Route);
  };

  const hasActiveFilters = selectedFilters.length > 0 || selectedPriceFilter;

  // Use location-boosted vendors for display
  // Client-side filtering is minimal since server does the heavy lifting
  const filteredVenues = displayVendors;

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <AirbnbHeader />

      {/* Mobile Filters Bottom Sheet */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowMobileFilters(false)}
          />
          <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-xl max-h-[80vh] overflow-y-auto animate-slide-in-up">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-700">Filters</h2>
                <button
                  onClick={() => setShowMobileFilters(false)}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <X className="h-6 w-6 text-gray-500" />
                </button>
              </div>

              {/* Filter content */}
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold text-gray-700 mb-3">
                    Quick filters
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {quickFilters.map((filter) => (
                      <button
                        key={filter.id}
                        onClick={() => toggleFilter(filter.id)}
                        className={cn(
                          "px-4 py-2 rounded-full border transition-all text-sm font-medium",
                          selectedFilters.includes(filter.id)
                            ? "bg-gray-700 text-white border-gray-700"
                            : "bg-white text-gray-700 border-gray-300 hover:border-gray-400 hover:bg-gray-50",
                        )}
                      >
                        {filter.icon} {filter.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-700 mb-3">
                    Price range
                  </h3>
                  <div className="grid grid-cols-1 gap-2">
                    {priceFilters.map((filter) => (
                      <button
                        key={filter.id}
                        onClick={() =>
                          setSelectedPriceFilter(
                            filter.id === selectedPriceFilter ? "" : filter.id,
                          )
                        }
                        className={cn(
                          "p-4 rounded-lg border text-left transition-all",
                          selectedPriceFilter === filter.id
                            ? "bg-gray-700 text-white border-gray-700"
                            : "bg-white text-gray-700 border-gray-300 hover:border-gray-400 hover:bg-gray-50",
                        )}
                      >
                        <div className="font-semibold">{filter.label}</div>
                        <div className="text-sm opacity-70">{filter.range}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-8 pt-6 border-t border-gray-200">
                <Button
                  variant="outline"
                  onClick={clearAllFilters}
                  className="flex-1 rounded-lg"
                >
                  Clear all
                </Button>
                <Button
                  variant="coral"
                  onClick={() => setShowMobileFilters(false)}
                  className="flex-1 rounded-lg"
                >
                  Show {filteredVenues.length} places
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="container mx-auto px-6 py-6">
        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <Input
              type="text"
              placeholder="Search by salon name or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const params = new URLSearchParams(searchParams.toString());
                  if (searchQuery.trim()) {
                    params.set("q", searchQuery.trim());
                  } else {
                    params.delete("q");
                  }
                  router.push(`/salons?${params.toString()}` as Route);
                }
              }}
              className="pl-10 h-12 rounded-lg border-gray-300"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  const params = new URLSearchParams(searchParams.toString());
                  params.delete("q");
                  router.push(`/salons?${params.toString()}` as Route);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-4 w-4 text-gray-500" />
              </button>
            )}
          </div>
        </div>

        {/* Search and Filters Bar */}
        <div className="flex items-center gap-4 mb-6">
          {/* Desktop Filters */}
          <div className="hidden lg:flex items-center gap-3 flex-1">
            {quickFilters.map((filter) => (
              <button
                key={filter.id}
                onClick={() => toggleFilter(filter.id)}
                className={cn(
                  "px-4 py-2 rounded-full border transition-colors whitespace-nowrap",
                  selectedFilters.includes(filter.id)
                    ? "bg-gray-700 text-white border-gray-700"
                    : "bg-white text-gray-700 border-gray-300 hover:border-gray-400",
                )}
              >
                {filter.icon} {filter.label}
              </button>
            ))}

            {priceFilters.map((filter) => (
              <button
                key={filter.id}
                onClick={() =>
                  setSelectedPriceFilter(
                    filter.id === selectedPriceFilter ? "" : filter.id,
                  )
                }
                className={cn(
                  "px-4 py-2 rounded-full border transition-colors whitespace-nowrap",
                  selectedPriceFilter === filter.id
                    ? "bg-gray-700 text-white border-gray-700"
                    : "bg-white text-gray-700 border-gray-300 hover:border-gray-400",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {/* Mobile Filters Button */}
          <Button
            variant="outline"
            onClick={() => setShowMobileFilters(true)}
            className="lg:hidden rounded-full"
          >
            <Filter className="h-4 w-4 mr-2" />
            Filters
          </Button>

          {/* View Toggle */}
          <div className="hidden lg:flex border border-gray-300 rounded-lg p-1">
            <button
              onClick={() => setViewMode("list")}
              className={cn(
                "px-3 py-1 rounded text-sm transition-colors",
                viewMode === "list"
                  ? "bg-gray-700 text-white"
                  : "text-gray-700 hover:bg-gray-100",
              )}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={cn(
                "px-3 py-1 rounded text-sm transition-colors",
                viewMode === "map"
                  ? "bg-gray-700 text-white"
                  : "text-gray-700 hover:bg-gray-100",
              )}
            >
              <Map className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Active Filters */}
        {hasActiveFilters && (
          <div className="flex items-center gap-2 mb-6">
            <span className="text-sm text-gray-600">Active filters:</span>
            {selectedFilters.map((filterId) => {
              const filter = quickFilters.find((f) => f.id === filterId);
              return filter ? (
                <Badge
                  key={filterId}
                  variant="secondary"
                  className="bg-gray-100"
                >
                  {filter.label}
                  <button
                    onClick={() => toggleFilter(filterId)}
                    className="ml-1"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ) : null;
            })}
            {selectedPriceFilter && (
              <Badge variant="secondary" className="bg-gray-100">
                {priceFilters.find((f) => f.id === selectedPriceFilter)?.label}
                <button
                  onClick={() => setSelectedPriceFilter("")}
                  className="ml-1"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="text-xs"
            >
              Clear all
            </Button>
          </div>
        )}

        {/* Results Count */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-sm text-gray-600">
              {filteredVenues.length} stays in selected area
            </h1>
            {searchParams.get("q") && (
              <p className="text-xs text-gray-500 mt-1">
                Showing results for "{searchParams.get("q")}"
              </p>
            )}
            {/* Location indicator - subtle, non-blocking */}
            {hasLocation && !searchParams.get("nearby") && (
              <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                <Navigation className="h-3 w-3" />
                Sorted by distance from you
              </p>
            )}
          </div>
        </div>

        {/* Venue Grid */}
        {loading ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <Loader2 className="h-12 w-12 animate-spin text-coral-500 mx-auto mb-4" />
              <p className="text-gray-600">Loading salons...</p>
            </div>
          </div>
        ) : filteredVenues.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600 text-lg">No salons found</p>
            <Button variant="coral" onClick={clearAllFilters} className="mt-4">
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-12">
            {filteredVenues.map((venue) => (
              <ServiceCard
                key={venue._id}
                id={venue._id}
                name={venue.businessName}
                image={
                  venue.profileImage ||
                  "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=400&fit=crop"
                }
                rating={venue.rating || 0}
                reviewCount={venue.totalBookings || 0}
                location={
                  venue.businessAddress?.city ||
                  venue.businessAddress?.state ||
                  "Location"
                }
                services={[venue.businessType || "Beauty & Wellness"]}
                priceRange="₹₹₹"
                isOpen={true}
              />
            ))}
          </div>
        )}

        {/* Load More */}
        {filteredVenues.length >= 8 && (
          <div className="text-center">
            <Button variant="outline" size="lg" className="rounded-lg">
              Show more
            </Button>
          </div>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNav activeTab="explore" />
    </div>
  );
}

export default function SalonsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="text-center">
            <Loader2 className="h-12 w-12 animate-spin text-coral-500 mx-auto mb-4" />
            <p className="text-gray-600">Loading salons...</p>
          </div>
        </div>
      }
    >
      <SalonsPageContent />
    </Suspense>
  );
}
