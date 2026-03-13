"use client";

import { useEffect, useState, Suspense, useMemo, useRef } from "react";
import type { Route } from "next";
import { getImageSrc } from "@/lib/cloudfront-utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { HeaderWrapper } from "@/components/nav/HeaderWrapper";
import MobileLogoHeader from "@/components/nav/mobile-logo-header";
import { BottomNav } from "@/components/nav/bottom-nav";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  MapPin,
  X,
  Star,
  Loader2,
  Navigation,
  SlidersHorizontal,
  Scissors,
  Sparkles,
  Sun,
  Waves,
  Droplets,
  Palette,
  Heart,
  Leaf,
  Home,
  Store,
  LayoutGrid,
} from "lucide-react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useUserLocation } from "@/hooks/useUserLocation";
import { ServiceCard } from "@/components/ui/service-card";

interface Vendor {
  _id: string;
  businessName: string;
  businessType?: string;
  serviceType?: "home" | "in_store" | "both";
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
  reviewCount?: number;
  totalBookings?: number;
  profileImage?: string;
  description?: string;
  priceRange?: string;
  distance?: number;
  services?: Array<{
    _id?: string;
    vendorId?: string;
    name: string;
    price: number;
    category: string;
    duration?: number;
    isActive?: boolean;
  }>;
}

// Service categories for filtering
const serviceCategories = [
  { id: "hair", label: "Hair Styling", Icon: Scissors },
  { id: "nails", label: "Nail Care", Icon: Sparkles },
  { id: "facial", label: "Facial/Skincare", Icon: Sun },
  { id: "massage", label: "Massage", Icon: Waves },
  { id: "spa", label: "Spa", Icon: Droplets },
  { id: "makeup", label: "Makeup", Icon: Palette },
  { id: "beauty", label: "Beauty", Icon: Heart },
  { id: "wellness", label: "Wellness", Icon: Leaf },
];

function SalonsPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { location, hasLocation } = useUserLocation();

  const [mounted, setMounted] = useState(false);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [userCity, setUserCity] = useState<string>("");
  const [isFetchingCity, setIsFetchingCity] = useState(false);

  // Filter states
  const [sortBy, setSortBy] = useState("recommended");
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState([0, 10000]); // Default to wide range (₹)
  const [minRating, setMinRating] = useState<number | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [serviceTypeFilter, setServiceTypeFilter] = useState<
    "all" | "home" | "in_store"
  >("all");
  const [visibleCount, setVisibleCount] = useState(12);

  // Set mounted flag
  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock body scroll when mobile filters are open
  useEffect(() => {
    if (showMobileFilters) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showMobileFilters]);

  // Initialize from URL params
  useEffect(() => {
    const services = searchParams.get("services");
    if (services) {
      setSelectedServices(services.split(","));
    }
    const rating = searchParams.get("minRating");
    if (rating) {
      setMinRating(parseFloat(rating));
    }
    const serviceTypeParam = searchParams.get("serviceType");
    if (serviceTypeParam === "home" || serviceTypeParam === "in_store") {
      setServiceTypeFilter(serviceTypeParam);
    }

    // Initialize price range from URL params if present
    const minPrice = searchParams.get("priceMin");
    const maxPrice = searchParams.get("priceMax");
    if (minPrice || maxPrice) {
      setPriceRange([
        minPrice ? Math.max(0, parseInt(minPrice)) : priceRange[0],
        maxPrice ? Math.min(10000, parseInt(maxPrice)) : priceRange[1],
      ]);
    }
  }, [searchParams]);

  // Fetch city name from coordinates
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
      } finally {
        setIsFetchingCity(false);
      }
    };

    fetchCity();
  }, [location, userCity]);

  // Fetch vendors whenever searchParams change (including on initial mount)
  const fetchVendors = async () => {
    try {
      setLoading(true);

      // Read all params directly from searchParams
      const queryParam = searchParams.get("q");
      const locationParam = searchParams.get("location");
      const latParam = searchParams.get("lat");
      const lngParam = searchParams.get("lng");
      const servicesParam = searchParams.get("services");
      const ratingParam = searchParams.get("minRating");
      const minPriceParam = searchParams.get("priceMin");
      const maxPriceParam = searchParams.get("priceMax");

      const requestBody: any = {
        limit: 50,
      };

      if (queryParam && queryParam.trim()) {
        requestBody.searchQuery = queryParam.trim();
      }

      // Handle location parameter with smart matching (area/city/state)
      if (locationParam && locationParam.trim()) {
        // Pass location as city parameter - the smart search will handle area/city/state fallback
        requestBody.city = locationParam.trim();
      }

      // Use coordinates from URL params, or fall back to browser geolocation
      if (latParam && lngParam) {
        const lat = parseFloat(latParam);
        const lng = parseFloat(lngParam);
        if (!isNaN(lat) && !isNaN(lng)) {
          requestBody.latitude = lat;
          requestBody.longitude = lng;
          requestBody.radius = 200;
        }
      } else if (hasLocation && location?.latitude && location?.longitude) {
        requestBody.latitude = location.latitude;
        requestBody.longitude = location.longitude;
        requestBody.radius = 200;
      }

      // Map sort to API sort - when coordinates available, default to distance
      if (requestBody.latitude && requestBody.longitude) {
        requestBody.sortBy = "distance";
        requestBody.sortOrder = "asc";
      } else {
        requestBody.sortBy = "rating";
        requestBody.sortOrder = "desc";
      }

      if (servicesParam) {
        // The API accepts a single serviceCategory. Use the first selected service if multiple are chosen.
        const first = servicesParam.split(",")[0];
        if (first && first !== "all") {
          requestBody.serviceCategory = first;
        }
      }

      // Service type filter (home / in_store / all)
      const serviceTypeParam = searchParams.get("serviceType");
      if (serviceTypeParam && serviceTypeParam !== "all") {
        requestBody.serviceType = serviceTypeParam;
      }

      if (ratingParam) {
        const rating = parseFloat(ratingParam);
        if (!isNaN(rating) && rating >= 0 && rating <= 5) {
          requestBody.rating = rating;
        }
      }

      // Attach price range filters if present in URL params
      if (minPriceParam || maxPriceParam) {
        const min = minPriceParam ? parseInt(minPriceParam) : undefined;
        const max = maxPriceParam ? parseInt(maxPriceParam) : undefined;
        requestBody.priceRange = {} as any;
        if (!isNaN(Number(min))) requestBody.priceRange.min = min;
        if (!isNaN(Number(max))) requestBody.priceRange.max = max;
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
          setVendors([]);
        }
      } else {
        setVendors([]);
      }
    } catch (error) {
      setVendors([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch vendors on mount and whenever URL params change
  // Extract param values to use as dependencies (objects don't trigger re-renders reliably)
  const queryParam = searchParams.get("q");
  const locationParam = searchParams.get("location");
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const serviceTypeParam = searchParams.get("serviceType");
  const servicesParam = searchParams.get("services");

  useEffect(() => {
    // Wait for client-side hydration to complete
    if (!mounted) return;

    // Always fetch when mounted and params change (including initial mount with params)
    // This ensures search works both when navigating from home AND when typing on /salons
    // Also re-fetch when browser location becomes available so distance is calculated
    fetchVendors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    queryParam,
    locationParam,
    latParam,
    lngParam,
    serviceTypeParam,
    servicesParam,
    mounted,
    hasLocation,
  ]);

  // Sort vendors based on selected sort option and city preference
  const sortedVendors = useMemo(() => {
    if (vendors.length === 0) return vendors;

    const sorted = [...vendors].sort((a, b) => {
      switch (sortBy) {
        case "near_me":
          // Distance ascending - closest first
          return (a.distance || 99999) - (b.distance || 99999);
        case "rating":
          return (b.rating || 0) - (a.rating || 0);
        case "price_low":
          return (
            Math.min(...(a.services?.map((s) => s.price) || [Infinity])) -
            Math.min(...(b.services?.map((s) => s.price) || [Infinity]))
          );
        case "price_high":
          return (
            Math.min(...(b.services?.map((s) => s.price) || [0])) -
            Math.min(...(a.services?.map((s) => s.price) || [0]))
          );
        case "recommended":
        default: {
          // Recommended: nearby salons first (if distance available), then by rating
          const aDist = a.distance || 99999;
          const bDist = b.distance || 99999;
          // Bucket by proximity: 0-5km, 5-15km, 15-30km, 30km+
          const aBucket = aDist <= 5 ? 0 : aDist <= 15 ? 1 : aDist <= 30 ? 2 : 3;
          const bBucket = bDist <= 5 ? 0 : bDist <= 15 ? 1 : bDist <= 30 ? 2 : 3;
          if (aBucket !== bBucket) return aBucket - bBucket;
          // Within same distance bucket, sort by rating
          return (b.rating || 0) - (a.rating || 0);
        }
      }
    });

    return sorted;
  }, [vendors, sortBy]);

  // Apply client-side filters
  const filteredVendors = useMemo(() => {
    let filtered = sortedVendors;

    // Filter by service type
    if (serviceTypeFilter !== "all") {
      filtered = filtered.filter((vendor) => {
        const st = (vendor.serviceType || "in_store").toLowerCase();
        if (serviceTypeFilter === "home") return st === "home" || st === "both";
        if (serviceTypeFilter === "in_store") return st === "in_store" || st === "both";
        return true;
      });
    }

    // Filter by selected services
    if (selectedServices.length > 0) {
      filtered = filtered.filter((vendor) =>
        vendor.services?.some((service) =>
          selectedServices.includes(service.category.toLowerCase()),
        ),
      );
    }

    // Filter by price range - only if user changed it from default
    if (priceRange[0] !== 0 || priceRange[1] !== 10000) {
      filtered = filtered.filter((vendor) => {
        if (!vendor.services || vendor.services.length === 0) return true;
        const minPrice = Math.min(...vendor.services.map((s) => s.price));
        return minPrice >= priceRange[0] && minPrice <= priceRange[1];
      });
    }

    // Filter by rating
    if (minRating) {
      filtered = filtered.filter((vendor) => (vendor.rating || 0) >= minRating);
    }

    return filtered;
  }, [sortedVendors, selectedServices, priceRange, minRating, serviceTypeFilter]);

  // Reset visible count when filters change
  useEffect(() => {
    setVisibleCount(12);
  }, [selectedServices, priceRange, minRating, sortBy]);

  const toggleService = (serviceId: string) => {
    setSelectedServices((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId],
    );
  };

  const applyFilters = () => {
    const params = new URLSearchParams(searchParams.toString());

    if (selectedServices.length > 0) {
      params.set("services", selectedServices.join(","));
    } else {
      params.delete("services");
    }

    if (minRating) {
      params.set("minRating", minRating.toString());
    } else {
      params.delete("minRating");
    }

    if (serviceTypeFilter !== "all") {
      params.set("serviceType", serviceTypeFilter);
    } else {
      params.delete("serviceType");
    }

    // Include price range in URL when changed from defaults
    if (priceRange[0] !== 0 || priceRange[1] !== 10000) {
      params.set("priceMin", priceRange[0].toString());
      params.set("priceMax", priceRange[1].toString());
    } else {
      params.delete("priceMin");
      params.delete("priceMax");
    }

    router.push(`/salons?${params.toString()}` as Route);
  };

  const resetFilters = () => {
    setSelectedServices([]);
    setPriceRange([0, 10000]); // Reset to default wide range
    setMinRating(null);
    setSortBy("recommended");
    setServiceTypeFilter("all");
    router.push("/salons" as Route);
  };

  const hasActiveFilters =
    selectedServices.length > 0 ||
    minRating !== null ||
    priceRange[0] !== 0 ||
    priceRange[1] !== 10000 ||
    serviceTypeFilter !== "all" ||
    sortBy !== "recommended";

  // Prevent hydration mismatch - show loading until mounted
  if (!mounted) {
    return (
      <div className="min-h-screen bg-background">
        <HeaderWrapper bg="#F2EAE0" />
        <MobileLogoHeader bg="#F2EAE0" />
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-8">
          <div className="flex items-center justify-center min-h-[250px] sm:min-h-[400px]">
            <div className="text-center">
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Loading...</p>
            </div>
          </div>
        </div>
        <BottomNav activeTab="explore" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted">
      <HeaderWrapper bg="#F2EAE0" />
      <MobileLogoHeader bg="#F2EAE0" />

      {/* Mobile Filters Modal */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowMobileFilters(false)}
          />

          {/* Sheet */}
          <div
            className="absolute bottom-0 left-0 right-0 bg-[#FAF7F4] rounded-t-3xl shadow-2xl flex flex-col"
            style={{ maxHeight: "92dvh" }}
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
              <div className="w-10 h-1 rounded-full bg-[#CDBEAB]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8DDD4] flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-bold text-[#433D35]">Filters</h2>
                {hasActiveFilters && (
                  <span className="bg-primary text-primary-foreground text-xs font-bold px-2 py-0.5 rounded-full">
                    {[
                      selectedServices.length > 0,
                      minRating !== null,
                      priceRange[0] !== 0 || priceRange[1] !== 10000,
                      serviceTypeFilter !== "all",
                      sortBy !== "recommended",
                    ].filter(Boolean).length}
                  </span>
                )}
              </div>
              <button
                onClick={() => setShowMobileFilters(false)}
                className="p-2 hover:bg-[#E8DDD4] rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-[#7A7267]" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

              {/* Sort By */}
              <div>
                <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Sort By</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: "recommended", label: "Recommended" },
                    ...(hasLocation ? [{ value: "near_me", label: "Near Me" }] : []),
                    { value: "rating", label: "Top Rated" },
                    { value: "price_low", label: "Price: Low → High" },
                    { value: "price_high", label: "Price: High → Low" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setSortBy(opt.value)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all text-left ${
                        sortBy === opt.value
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-white text-[#433D35] border-[#CDBEAB] hover:border-primary/50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Service Type */}
              <div>
                <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Service Type</h3>
                <div className="flex gap-2">
                  {[
                    { value: "all" as const, label: "All", Icon: LayoutGrid },
                    { value: "home" as const, label: "Home", Icon: Home },
                    { value: "in_store" as const, label: "In-Store", Icon: Store },
                  ].map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      onClick={() => setServiceTypeFilter(value)}
                      className={`flex-1 flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-bold transition-all ${
                        serviceTypeFilter === value
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-white text-[#433D35] border-[#CDBEAB] hover:border-primary/50"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Service Categories */}
              <div>
                <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Category</h3>
                <div className="grid grid-cols-2 gap-2">
                  {serviceCategories.map(({ id, label, Icon }) => {
                    const active = selectedServices.includes(id);
                    return (
                      <button
                        key={id}
                        onClick={() => toggleService(id)}
                        className={`flex items-center gap-2 px-3 py-3 rounded-xl border text-sm font-medium transition-all ${
                          active
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-white text-[#433D35] border-[#CDBEAB] hover:border-primary/50"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price Range */}
              <div>
                <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Price Range</h3>
                <div className="bg-white rounded-xl border border-[#CDBEAB] p-4">
                  <div className="flex items-end gap-3 mb-4">
                    <div className="flex-1">
                      <p className="text-xs text-[#7A7267] mb-1.5">Min (₹)</p>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={priceRange[0]}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(10000, parseInt(e.target.value) || 0));
                          setPriceRange([val, Math.max(val, priceRange[1])]);
                        }}
                        className="w-full px-3 py-2 border border-[#CDBEAB] rounded-lg text-sm font-semibold text-[#433D35] focus:outline-none focus:border-primary"
                      />
                    </div>
                    <span className="text-[#CDBEAB] font-bold pb-2">—</span>
                    <div className="flex-1">
                      <p className="text-xs text-[#7A7267] mb-1.5">Max (₹)</p>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={priceRange[1]}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(10000, parseInt(e.target.value) || 10000));
                          setPriceRange([Math.min(priceRange[0], val), val]);
                        }}
                        className="w-full px-3 py-2 border border-[#CDBEAB] rounded-lg text-sm font-semibold text-[#433D35] focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10000"
                    step="100"
                    value={priceRange[1]}
                    onChange={(e) => setPriceRange([priceRange[0], parseInt(e.target.value)])}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer accent-primary bg-[#E8DDD4]"
                  />
                  <div className="flex justify-between text-xs text-[#7A7267] mt-1.5">
                    <span>₹0</span>
                    <span>₹10,000</span>
                  </div>
                </div>
              </div>

              {/* Star Rating */}
              <div>
                <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Minimum Rating</h3>
                <div className="grid grid-cols-4 gap-2">
                  {[3.5, 4.0, 4.5, 5.0].map((value) => (
                    <button
                      key={value}
                      onClick={() => setMinRating(minRating === value ? null : value)}
                      className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border text-xs font-bold transition-all ${
                        minRating === value
                          ? "bg-amber-400 text-white border-amber-400"
                          : "bg-white text-[#433D35] border-[#CDBEAB] hover:border-amber-300"
                      }`}
                    >
                      <Star className={`w-4 h-4 ${minRating === value ? "fill-white text-white" : "fill-amber-400 text-amber-400"}`} />
                      <span>{value}+</span>
                    </button>
                  ))}
                </div>
              </div>

            </div>

            {/* Footer actions */}
            <div className="flex-shrink-0 px-6 py-4 border-t border-[#E8DDD4] bg-[#FAF7F4] flex gap-3">
              <button
                onClick={() => { resetFilters(); setShowMobileFilters(false); }}
                className="flex-1 py-3 rounded-xl border border-[#CDBEAB] text-[#433D35] text-sm font-semibold hover:bg-[#E8DDD4] transition-colors"
              >
                Reset
              </button>
              <button
                onClick={() => { applyFilters(); setShowMobileFilters(false); }}
                className="flex-[2] py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors"
              >
                Show {filteredVendors.length} salons
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pt-mobile-header md:pt-8 pb-24 lg:pb-8"
        style={{ paddingTop: "calc(4.5rem + env(safe-area-inset-top, 0px))" }}
      >
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">
                Book your next appointment
              </h1>
              <p className="text-sm sm:text-base text-primary">
                Discover and book the best beauty and wellness professionals
                {userCity && ` in ${userCity}`}.
              </p>
            </div>
            {/* Mobile Filter Button */}
            <Button
              onClick={() => setShowMobileFilters(true)}
              className="lg:hidden flex items-center gap-2 bg-background border border-border text-foreground hover:bg-accent flex-shrink-0"
              size="sm"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Filters</span>
            </Button>
          </div>
          {userCity && (
            <div className="mt-2 text-xs sm:text-sm text-primary flex items-center gap-2">
              <MapPin className="h-3 w-3 sm:h-4 sm:w-4" />
              <span>Showing salons in {userCity} first</span>
            </div>
          )}
        </div>

        <div className="flex gap-8">
          {/* Filters Sidebar */}
          <aside className="hidden lg:block w-72 flex-shrink-0">
            <div className="bg-[#FAF7F4] rounded-2xl shadow-sm sticky top-6 overflow-hidden border border-[#E8DDD4] flex flex-col max-h-[calc(100vh-6rem)]">

              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8DDD4] flex-shrink-0">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-primary" />
                  <h2 className="font-bold text-[#433D35]">Filters</h2>
                  {hasActiveFilters && (
                    <span className="bg-primary text-primary-foreground text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                      {[
                        selectedServices.length > 0,
                        minRating !== null,
                        priceRange[0] !== 0 || priceRange[1] !== 10000,
                        serviceTypeFilter !== "all",
                        sortBy !== "recommended",
                      ].filter(Boolean).length}
                    </span>
                  )}
                </div>
                {hasActiveFilters && (
                  <button
                    onClick={resetFilters}
                    className="text-xs text-primary hover:text-primary/80 font-semibold"
                  >
                    Reset all
                  </button>
                )}
              </div>

              {/* Scrollable sections */}
              <div className="flex-1 overflow-y-auto divide-y divide-[#E8DDD4]">

                {/* Sort By */}
                <div className="px-5 py-4">
                  <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Sort By</h3>
                  <div className="space-y-1">
                    {[
                      { value: "recommended", label: "Recommended" },
                      ...(hasLocation ? [{ value: "near_me", label: "Near Me" }] : []),
                      { value: "rating", label: "Top Rated" },
                      { value: "price_low", label: "Price: Low → High" },
                      { value: "price_high", label: "Price: High → Low" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setSortBy(opt.value)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left ${
                          sortBy === opt.value
                            ? "bg-primary text-primary-foreground"
                            : "text-[#433D35] hover:bg-[#E8DDD4]"
                        }`}
                      >
                        {opt.label}
                        {sortBy === opt.value && <span className="text-xs opacity-80">✓</span>}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Service Type */}
                <div className="px-5 py-4">
                  <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Service Type</h3>
                  <div className="flex gap-2">
                    {[
                      { value: "all" as const, label: "All", Icon: LayoutGrid },
                      { value: "home" as const, label: "Home", Icon: Home },
                      { value: "in_store" as const, label: "In-Store", Icon: Store },
                    ].map(({ value, label, Icon }) => (
                      <button
                        key={value}
                        onClick={() => setServiceTypeFilter(value)}
                        className={`flex-1 flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border text-xs font-bold transition-all ${
                          serviceTypeFilter === value
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-white text-[#433D35] border-[#CDBEAB] hover:border-primary/50"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Service Categories */}
                <div className="px-5 py-4">
                  <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Category</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {serviceCategories.map(({ id, label, Icon }) => {
                      const active = selectedServices.includes(id);
                      return (
                        <button
                          key={id}
                          onClick={() => toggleService(id)}
                          className={`flex items-center gap-2 px-2.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-white text-[#433D35] border-[#CDBEAB] hover:border-primary/50"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Price Range */}
                <div className="px-5 py-4">
                  <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Price Range</h3>
                  <div className="space-y-3">
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <p className="text-xs text-[#7A7267] mb-1">Min (₹)</p>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={priceRange[0]}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(10000, parseInt(e.target.value) || 0));
                            setPriceRange([val, Math.max(val, priceRange[1])]);
                          }}
                          className="w-full px-2.5 py-2 border border-[#CDBEAB] rounded-lg text-xs font-semibold text-[#433D35] bg-white focus:outline-none focus:border-primary"
                        />
                      </div>
                      <span className="text-[#CDBEAB] font-bold pb-2">—</span>
                      <div className="flex-1">
                        <p className="text-xs text-[#7A7267] mb-1">Max (₹)</p>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={priceRange[1]}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(10000, parseInt(e.target.value) || 10000));
                            setPriceRange([Math.min(priceRange[0], val), val]);
                          }}
                          className="w-full px-2.5 py-2 border border-[#CDBEAB] rounded-lg text-xs font-semibold text-[#433D35] bg-white focus:outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10000"
                      step="100"
                      value={priceRange[1]}
                      onChange={(e) => setPriceRange([priceRange[0], parseInt(e.target.value)])}
                      className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-primary bg-[#E8DDD4]"
                    />
                    <div className="flex justify-between text-xs text-[#7A7267]">
                      <span>₹0</span>
                      <span className="font-semibold text-[#433D35]">
                        ₹{priceRange[0].toLocaleString()} – ₹{priceRange[1].toLocaleString()}
                      </span>
                      <span>₹10k</span>
                    </div>
                  </div>
                </div>

                {/* Star Rating */}
                <div className="px-5 py-4">
                  <h3 className="text-xs font-bold text-[#7A7267] uppercase tracking-wider mb-3">Minimum Rating</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {[3.5, 4.0, 4.5, 5.0].map((value) => (
                      <button
                        key={value}
                        onClick={() => setMinRating(minRating === value ? null : value)}
                        className={`flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                          minRating === value
                            ? "bg-amber-400 text-white border-amber-400"
                            : "bg-white text-[#433D35] border-[#CDBEAB] hover:border-amber-300"
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${minRating === value ? "fill-white text-white" : "fill-amber-400 text-amber-400"}`} />
                        <span>{value}+</span>
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* Apply Footer */}
              <div className="flex-shrink-0 px-5 py-4 border-t border-[#E8DDD4] bg-[#FAF7F4]">
                <button
                  onClick={applyFilters}
                  className="w-full py-3 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold rounded-xl transition-colors"
                >
                  Apply Filters ({filteredVendors.length})
                </button>
              </div>

            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1">
            {/* Active Filters */}
            {hasActiveFilters && (
              <div className="mb-6 flex items-center gap-2 flex-wrap">
                {selectedServices.map((serviceId) => {
                  const service = serviceCategories.find(
                    (s) => s.id === serviceId,
                  );
                  return service ? (
                    <Badge
                      key={serviceId}
                      variant="secondary"
                      className="bg-primary/20 text-primary px-3 py-1"
                    >
                      {service.label}
                      <button
                        onClick={() => toggleService(serviceId)}
                        className="ml-2"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ) : null;
                })}
                {minRating && (
                  <Badge
                    variant="secondary"
                    className="bg-primary/20 text-primary px-3 py-1"
                  >
                    {minRating}★ & up
                    <button onClick={() => setMinRating(null)} className="ml-2">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
                {(priceRange[0] !== 0 || priceRange[1] !== 10000) && (
                  <Badge
                    variant="secondary"
                    className="bg-primary/20 text-primary px-3 py-1"
                  >
                    ₹{priceRange[0]} - ₹{priceRange[1]}
                    <button
                      onClick={() => setPriceRange([0, 10000])}
                      className="ml-2"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
                {serviceTypeFilter !== "all" && (
                  <Badge
                    variant="secondary"
                    className="bg-primary/20 text-primary px-3 py-1"
                  >
                    {serviceTypeFilter === "home" ? "Home Service" : "In-Store"}
                    <button
                      onClick={() => setServiceTypeFilter("all")}
                      className="ml-2"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
              </div>
            )}

            {/* Results */}
            {loading ? (
              <div className="flex items-center justify-center min-h-[250px] sm:min-h-[400px]">
                <div className="text-center">
                  <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
                  <p className="text-muted-foreground">Loading salons...</p>
                </div>
              </div>
            ) : filteredVendors.length === 0 ? (
              <div className="text-center py-12 bg-background rounded-xl">
                <p className="text-muted-foreground text-lg">No salons found</p>
                <Button
                  onClick={resetFilters}
                  className="mt-4 bg-primary hover:bg-primary/90"
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <>
                <div className="mb-4 text-sm text-muted-foreground">
                  {filteredVendors.length} salons available
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredVendors.slice(0, visibleCount).map((salon, index) => {
                    const minPrice =
                      salon.services && salon.services.length > 0
                        ? Math.min(...salon.services.map((s) => s.price))
                        : 0;
                    return (
                      <ServiceCard
                        key={salon._id}
                        id={salon._id}
                        name={salon.businessName}
                        image={
                          salon.profileImage
                            ? getImageSrc(salon.profileImage)
                            : "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=400&fit=crop"
                        }
                        rating={parseFloat((salon.rating || 0).toFixed(1))}
                        reviewCount={salon.reviewCount || salon.totalBookings || 0}
                        location={[salon.businessAddress?.area, salon.businessAddress?.city].filter(Boolean).join(", ")}
                        services={salon.services?.map((s) => s.name) || []}
                        priceRange={`₹${minPrice > 0 ? minPrice.toLocaleString() : "499"}`}
                        serviceType={salon.businessType === "home" ? "home" : salon.businessType === "both" ? "both" : "in_store"}
                        priority={index < 2}
                      />
                    );
                  })}
                </div>

                {/* Show More */}
                {visibleCount < filteredVendors.length && (
                  <div className="text-center mt-8">
                    <Button
                      variant="outline"
                      className="rounded-lg border-primary text-primary hover:bg-accent"
                      onClick={() => setVisibleCount((prev) => prev + 12)}
                    >
                      Show More Salons ({filteredVendors.length - visibleCount}{" "}
                      remaining)
                    </Button>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <BottomNav activeTab="explore" />
    </div>
  );
}

export default function SalonsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="text-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Loading salons...</p>
          </div>
        </div>
      }
    >
      <SalonsPageContent />
    </Suspense>
  );
}
