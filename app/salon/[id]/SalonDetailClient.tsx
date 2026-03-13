"use client";

import { useState, useEffect, useCallback, memo } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { getImageSrc } from "@/lib/cloudfront-utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AirbnbHeader } from "@/components/nav/airbnb-header";
import { BottomNav } from "@/components/nav/bottom-nav";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import {
  Star,
  MapPin,
  Share2,
  Heart,
  CheckCircle,
  Loader2,
  Store,
  Home,
} from "lucide-react";
import { useBehaviorTracking } from "@/hooks/useBehaviorTracking";

// Lazy load heavy components that don't block initial render
const SalonReviewsSection = dynamic(
  () =>
    import("@/components/reviews/SalonReviewsSection").then((mod) => ({
      default: mod.SalonReviewsSection,
    })),
  {
    loading: () => (
      <div className="space-y-4 p-6">
        <div className="h-6 w-32 bg-accent rounded animate-pulse" />
        <div className="h-20 bg-accent rounded animate-pulse" />
        <div className="h-20 bg-accent rounded animate-pulse" />
      </div>
    ),
    ssr: false,
  },
);

const BookingForm = dynamic(
  () =>
    import("@/components/booking/BookingForm").then((mod) => ({
      default: mod.BookingForm,
    })),
  {
    loading: () => (
      <div className="p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
      </div>
    ),
    ssr: false,
  },
);

const SalonMap = dynamic(
  () => import("@/components/map").then((mod) => ({ default: mod.SalonMap })),
  {
    loading: () => (
      <div className="h-[200px] bg-accent rounded-lg animate-pulse" />
    ),
    ssr: false,
  },
);

const TrustSignals = dynamic(
  () =>
    import("@/components/recommendations/TrustSignals").then((mod) => ({
      default: mod.TrustSignals,
    })),
  { ssr: false },
);

const CouponDisplay = dynamic(
  () =>
    import("@/components/coupons/CouponDisplay").then((mod) => ({
      default: mod.CouponDisplay,
    })),
  { ssr: false },
);

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SalonPageData {
  vendor: {
    _id: string;
    businessName: string;
    businessType?: string;
    businessAddress?: {
      street?: string;
      area?: string;
      city?: string;
      state?: string;
      zipCode?: string;
      country?: string;
      coordinates?: {
        latitude: number;
        longitude: number;
      };
    };
    rating?: number;
    totalBookings?: number;
    profileImage?: string;
    images?: string[];
    description?: string;
    amenities?: string[];
    createdAt?: string;
  };
  services: Array<{
    id: string;
    name: string;
    duration: number;
    price: number;
    description?: string;
    category?: string;
    active: boolean;
    serviceType?: "instore" | "home" | "both";
  }>;
  reviews: {
    items: Array<{
      _id: string;
      rating: number;
      reviewText: string;
      comment?: string;
      createdAt: string;
      customerId: {
        firstName: string;
        lastName: string;
      };
      helpful?: number;
    }>;
    stats: {
      totalReviews: number;
      averageRating: number;
    };
  };
  availability: {
    schedule: Record<string, { open: string; close: string } | null>;
    isOpen: boolean;
  };
}

// ─── Gallery Component (memoized) ────────────────────────────────────────────

const GalleryImage = memo(function GalleryImage({
  src,
  alt,
  sizes,
  priority,
  className,
  children,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Image
        src={getImageSrc(src)}
        alt={alt}
        fill
        className="object-cover transition-transform duration-300 group-hover:scale-105"
        sizes={sizes}
        priority={priority}
        onError={(e) => {
          const target = e.currentTarget;
          target.srcset = "";
          target.src =
            "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=800&h=600&fit=crop";
        }}
      />
      {children}
    </div>
  );
});

// ─── Main Client Component ──────────────────────────────────────────────────

export default function SalonDetailClient({
  data,
  vendorId,
}: {
  data: SalonPageData;
  vendorId: string;
}) {
  const { vendor, services, reviews, availability } = data;
  const { user } = useAuth();
  const { trackStoreView, trackStoreLeave, trackFavorite } =
    useBehaviorTracking();

  const [isFavorited, setIsFavorited] = useState(false);
  const [selectedService, setSelectedService] = useState<{
    id: string;
    name: string;
    duration: string;
    price: string;
    description?: string;
    _id?: string;
    durationInMinutes?: number;
    priceValue?: number;
    category?: string;
  } | null>(null);
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [reviewBookingId, setReviewBookingId] = useState<string | undefined>();
  const [activeTab, setActiveTab] = useState<
    "services" | "about" | "reviews" | "portfolio"
  >("services");
  const [serviceFilter, setServiceFilter] = useState<"all" | "instore" | "home">("all");

  // Check URL params for auto-opening review form
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const shouldShowReview = urlParams.get("showReview") === "true";
    const urlBookingId = urlParams.get("bookingId");
    if (shouldShowReview && urlBookingId) {
      setReviewBookingId(urlBookingId);
      setActiveTab("reviews");
    }
  }, []);

  // Check favorites & review eligibility (auth-dependent, non-blocking)
  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem("accessToken");
    if (!token) return;

    // Fire both in parallel — non-blocking secondary data
    const favPromise = fetch("/api/favorites", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.favorites) {
          const found = data.favorites.some(
            (f: any) => (f.vendorId?._id || f.vendorId) === vendorId,
          );
          setIsFavorited(found);
        }
      })
      .catch(() => {});

    const eligPromise = fetch(
      `/api/reviews/eligibility?salonId=${vendorId}`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setCanReview(data.canReview || false);
          setReviewBookingId(data.bookingId);
        }
      })
      .catch(() => {});
  }, [user, vendorId]);

  // Track store view for recommendations
  useEffect(() => {
    trackStoreView(vendorId, vendor.businessName, vendor.businessType);
    return () => {
      trackStoreLeave(vendorId);
    };
  }, [vendorId, vendor.businessName, vendor.businessType, trackStoreView, trackStoreLeave]);

  const handleToggleFavorite = useCallback(async () => {
    if (!user) {
      toast({
        title: "Please sign in to save favorites",
        variant: "destructive",
      });
      return;
    }
    const token = localStorage.getItem("accessToken");
    if (!token) return;
    try {
      if (isFavorited) {
        await fetch(`/api/favorites/${vendorId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        setIsFavorited(false);
        trackFavorite(vendorId, vendor.businessName, false);
        toast({ title: "Removed from favorites" });
      } else {
        await fetch("/api/favorites", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ vendorId }),
        });
        setIsFavorited(true);
        trackFavorite(vendorId, vendor.businessName, true);
        toast({ title: "Added to favorites" });
      }
    } catch {
      toast({ title: "Failed to update favorites", variant: "destructive" });
    }
  }, [user, vendorId, isFavorited, vendor.businessName, trackFavorite]);

  const handleShare = useCallback(async () => {
    const shareData = {
      title: vendor.businessName || "Check out this salon",
      text: `Check out ${vendor.businessName} on our platform!`,
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast({ title: "Link copied to clipboard!" });
      }
    } catch {
      // User cancelled
    }
  }, [vendor.businessName]);

  const handleBookService = useCallback(
    (service: (typeof services)[0]) => {
      setSelectedService({
        id: service.id,
        name: service.name,
        duration: `${service.duration} mins`,
        price: `₹${service.price}`,
        description: service.description,
        _id: service.id,
        durationInMinutes: service.duration,
        priceValue: service.price,
        category: service.category,
      });
      setIsBookingDialogOpen(true);
    },
    [],
  );

  const schedule = availability.schedule;

  return (
    <div className="min-h-screen bg-background">
      <AirbnbHeader bg="#F2EAE0" />

      {/* Breadcrumb */}
      <div className="bg-background border-b border-border">
        <div className="container mx-auto px-4 py-2 max-w-7xl">
          <div className="flex items-center gap-2 text-xs md:text-sm">
            <Link href="/" className="text-primary hover:underline">
              Home
            </Link>
            <span className="text-muted-foreground">/</span>
            <Link href="/salons" className="text-primary hover:underline">
              Salons
            </Link>
            <span className="text-muted-foreground">/</span>
            <Link href="/salons" className="text-primary hover:underline">
              {vendor.businessAddress?.city || "City"}
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="text-foreground">{vendor.businessName}</span>
          </div>
        </div>
      </div>

      {/* Salon Header */}
      <div className="bg-background border-b border-border">
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-7xl">
          <div className="flex flex-col gap-4">
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-foreground mb-2 md:mb-3">
                {vendor.businessName}
              </h1>
              <div className="flex flex-wrap items-center gap-2 md:gap-4 text-xs md:text-sm">
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  <span className="font-semibold text-foreground">
                    {reviews.stats.averageRating || "N/A"}
                  </span>
                  <span className="text-muted-foreground">
                    ({reviews.stats.totalReviews || 0} reviews)
                  </span>
                </div>
                <span className="text-muted-foreground">•</span>
                <div className="flex items-center gap-1 text-foreground">
                  <MapPin className="h-4 w-4" />
                  <span>
                    {vendor.businessAddress?.city || "Location"}
                    {vendor.businessAddress?.state &&
                      `, ${vendor.businessAddress.state}`}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 md:gap-3">
              <Badge
                variant="outline"
                className="border-primary text-primary px-2 py-1 text-xs"
              >
                <CheckCircle className="h-3 w-3 mr-1" />
                Verified Partner
              </Badge>
              {(reviews.stats.averageRating ?? 0) >= 4.5 && (
                <Badge
                  variant="outline"
                  className="border-blue-600 text-blue-600 px-2 py-1 text-xs"
                >
                  🏆 Top Rated
                </Badge>
              )}
              <div className="ml-auto flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-full hover:bg-accent"
                  onClick={handleToggleFavorite}
                  aria-label={
                    isFavorited
                      ? "Remove from favorites"
                      : "Add to favorites"
                  }
                >
                  <Heart
                    className={`h-5 w-5 ${
                      isFavorited
                        ? "fill-red-500 text-red-500"
                        : "text-muted-foreground"
                    }`}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-full hover:bg-accent"
                  onClick={handleShare}
                  aria-label="Share salon"
                >
                  <Share2 className="h-5 w-5 text-muted-foreground" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Trust Signals */}
      <div className="bg-background border-b border-border">
        <div className="container mx-auto px-4 py-3 max-w-7xl">
          <TrustSignals vendorId={vendorId} compact={false} />
        </div>
      </div>

      {/* Gallery */}
      <section className="bg-background">
        <div className="container mx-auto px-4 py-0 max-w-7xl">
          {vendor.images && vendor.images.length > 0 ? (
            <div className="grid grid-cols-2 grid-rows-4 md:grid-cols-4 md:grid-rows-2 gap-2 h-[300px] sm:h-[380px] md:h-[400px]">
              <GalleryImage
                src={vendor.images[0]}
                alt={`${vendor.businessName} 1`}
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
                className="col-span-2 row-span-2 relative rounded-tl-2xl rounded-tr-2xl md:rounded-tr-none md:rounded-l-2xl overflow-hidden group"
              />
              <GalleryImage
                src={vendor.images[1] || vendor.images[0]}
                alt={`${vendor.businessName} 2`}
                sizes="(max-width: 768px) 50vw, 25vw"
                className="relative overflow-hidden group"
              />
              <GalleryImage
                src={vendor.images[2] || vendor.images[0]}
                alt={`${vendor.businessName} 3`}
                sizes="(max-width: 768px) 50vw, 25vw"
                className="relative md:rounded-tr-2xl overflow-hidden group"
              />
              <GalleryImage
                src={vendor.images[3] || vendor.images[0]}
                alt={`${vendor.businessName} 4`}
                sizes="(max-width: 768px) 50vw, 25vw"
                className="relative rounded-bl-2xl md:rounded-bl-none overflow-hidden group"
              />
              <GalleryImage
                src={vendor.images[4] || vendor.images[0]}
                alt={`${vendor.businessName} 5`}
                sizes="(max-width: 768px) 50vw, 25vw"
                className="relative rounded-br-2xl overflow-hidden group"
              >
                {vendor.images.length > 5 && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="bg-background text-foreground hover:bg-accent"
                    >
                      <svg
                        className="h-4 w-4 mr-2"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      Show all photos
                    </Button>
                  </div>
                )}
              </GalleryImage>
            </div>
          ) : (
            <div className="h-[200px] sm:h-[300px] md:h-[400px] bg-accent rounded-2xl flex items-center justify-center">
              <p className="text-muted-foreground">No images available</p>
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="bg-background">
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content - Left Side */}
            <div className="lg:col-span-2">
              {/* Tabs */}
              <div className="bg-background mb-4 md:mb-6">
                <div className="border-b border-border">
                  <div className="flex gap-4 md:gap-8 px-0 md:px-2 overflow-x-auto">
                    {(
                      [
                        { key: "services", label: "Services" },
                        { key: "about", label: "About" },
                        {
                          key: "reviews",
                          label: `Reviews${reviews.stats.totalReviews ? ` (${reviews.stats.totalReviews})` : ""}`,
                        },
                        { key: "portfolio", label: "Portfolio" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`py-4 border-b-2 font-medium whitespace-nowrap transition-colors ${
                          activeTab === tab.key
                            ? "border-primary text-primary"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* SERVICES TAB */}
              {activeTab === "services" && (
                <div className="bg-background mb-4 md:mb-6">
                  <div className="flex items-center justify-between mb-4 md:mb-6">
                    <h2 className="text-lg md:text-xl font-bold text-foreground">
                      Services
                    </h2>
                    <span className="text-xs md:text-sm text-primary">
                      {services.length} services
                    </span>
                  </div>

                  {/* Service Type Toggle */}
                  <div className="mb-5">
                    <div
                      style={{ backgroundColor: '#DBCDBC', border: '1px solid rgba(205,190,171,0.95)' }}
                      className="inline-flex items-center gap-1 rounded-full p-1.5 shadow-inner"
                    >
                      <button
                        onClick={() => setServiceFilter("all")}
                        className={`px-4 py-1.5 text-sm rounded-full whitespace-nowrap transition-all duration-300 ${
                          serviceFilter === "all"
                            ? "bg-primary text-white font-bold shadow-md"
                            : "text-[#7A7267] font-semibold hover:text-[#433D35]"
                        }`}
                      >
                        All
                      </button>
                      <button
                        onClick={() => setServiceFilter("instore")}
                        className={`px-4 py-1.5 text-sm rounded-full flex items-center gap-1.5 whitespace-nowrap transition-all duration-300 ${
                          serviceFilter === "instore"
                            ? "bg-primary text-white font-bold shadow-md"
                            : "text-[#7A7267] font-semibold hover:text-[#433D35]"
                        }`}
                      >
                        <Store className="h-3.5 w-3.5 shrink-0" />
                        In-store
                      </button>
                      <button
                        onClick={() => setServiceFilter("home")}
                        className={`px-4 py-1.5 text-sm rounded-full flex items-center gap-1.5 whitespace-nowrap transition-all duration-300 ${
                          serviceFilter === "home"
                            ? "bg-primary text-white font-bold shadow-md"
                            : "text-[#7A7267] font-semibold hover:text-[#433D35]"
                        }`}
                      >
                        <Home className="h-3.5 w-3.5 shrink-0" />
                        Home Service
                      </button>
                    </div>
                  </div>

                  {services.length === 0 ? (
                    <div className="text-center py-12 bg-secondary rounded-lg">
                      <p className="text-muted-foreground">
                        No services available
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 md:space-y-4">
                      {services
                        .filter((service) => {
                          if (serviceFilter === "all") return true;
                          const st = service.serviceType || "instore";
                          if (serviceFilter === "instore") return st === "instore" || st === "both";
                          if (serviceFilter === "home") return st === "home" || st === "both";
                          return true;
                        })
                        .map((service) => {
                          const st = service.serviceType || "instore";
                          return (
                        <div
                          key={service.id}
                          className="rounded-lg p-3 md:p-4 border border-border flex items-start justify-between transition-all hover:border-primary/30 hover:shadow-md"
                          style={{ backgroundColor: "#F2EAE0" }}
                        >
                          <div className="flex-1 pr-3 md:pr-4">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h3 className="text-sm md:text-base font-semibold text-foreground">
                                {service.name}
                              </h3>
                              {/* Service type badge */}
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                                st === "home"
                                  ? "bg-blue-100 text-blue-700"
                                  : st === "both"
                                  ? "bg-purple-100 text-purple-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}>
                                {st === "home" ? (
                                  <Home className="h-3 w-3" />
                                ) : st === "both" ? (
                                  <>
                                    <Store className="h-3 w-3" />
                                    <Home className="h-3 w-3" />
                                  </>
                                ) : (
                                  <Store className="h-3 w-3" />
                                )}
                                {st === "home" ? "Home Service" : st === "both" ? "Home + In-store" : "In-store"}
                              </span>
                            </div>
                            <p className="text-xs md:text-sm mb-2 leading-relaxed line-clamp-2 text-muted-foreground">
                              {service.description ||
                                "Professional service with premium products and expert techniques."}
                            </p>
                            <div className="flex items-center gap-2 md:gap-3 text-xs md:text-sm text-muted-foreground">
                              <span>{service.duration} min</span>
                              <Badge
                                variant="secondary"
                                className="text-xs px-2 py-0 bg-accent text-foreground"
                              >
                                {service.category || "General"}
                              </Badge>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2 md:gap-3 ml-3 md:ml-4">
                            <span className="text-lg md:text-xl font-bold text-foreground">
                              ₹{service.price}
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs md:text-sm px-3 md:px-4 text-primary border-primary hover:bg-primary/10"
                              onClick={() => handleBookService(service)}
                            >
                              + Add
                            </Button>
                          </div>
                        </div>
                          );
                        })}
                      {/* Empty state for filtered results */}
                      {services.filter((service) => {
                        if (serviceFilter === "all") return true;
                        const st = service.serviceType || "instore";
                        if (serviceFilter === "instore") return st === "instore" || st === "both";
                        if (serviceFilter === "home") return st === "home" || st === "both";
                        return true;
                      }).length === 0 && (
                        <div className="text-center py-10 bg-secondary/50 rounded-lg">
                          <Home className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                          <p className="text-muted-foreground font-medium">
                            No {serviceFilter === "home" ? "home" : "in-store"} services available
                          </p>
                          <button
                            onClick={() => setServiceFilter("all")}
                            className="mt-2 text-sm text-primary hover:underline"
                          >
                            View all services
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ABOUT TAB */}
              {activeTab === "about" && (
                <div className="bg-background rounded-lg p-6">
                  <h2 className="text-2xl font-bold text-foreground mb-4">
                    About {vendor.businessName}
                  </h2>
                  <div className="prose max-w-none">
                    <p className="text-muted-foreground mb-4">
                      {vendor.description ||
                        "Welcome to our salon! We provide premium beauty and wellness services with experienced professionals."}
                    </p>
                    <div className="mt-6 space-y-4">
                      <div>
                        <h3 className="text-lg font-semibold text-foreground mb-2">
                          Business Type
                        </h3>
                        <p className="text-muted-foreground">
                          {vendor.businessType || "Salon & Spa"}
                        </p>
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-foreground mb-2">
                          Location
                        </h3>
                        <p className="text-muted-foreground">
                          {vendor.businessAddress?.street &&
                            `${vendor.businessAddress.street}, `}
                          {vendor.businessAddress?.city &&
                            `${vendor.businessAddress.city}, `}
                          {vendor.businessAddress?.state}{" "}
                          {vendor.businessAddress?.zipCode}
                        </p>
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-foreground mb-2">
                          Get in Touch
                        </h3>
                        <p className="text-muted-foreground">
                          Book a service to communicate via the platform
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* REVIEWS TAB */}
              {activeTab === "reviews" && (
                <div className="bg-background rounded-lg p-6">
                  <SalonReviewsSection
                    salonId={vendorId}
                    salonName={vendor.businessName}
                    canReview={canReview}
                    bookingId={reviewBookingId}
                    reviews={reviews.items}
                    averageRating={reviews.stats.averageRating || 0}
                    totalReviews={reviews.stats.totalReviews || 0}
                  />
                </div>
              )}

              {/* PORTFOLIO TAB */}
              {activeTab === "portfolio" && (
                <div className="bg-background rounded-lg p-6">
                  <h2 className="text-2xl font-bold text-foreground mb-6">
                    Portfolio
                  </h2>
                  {vendor.images && vendor.images.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {vendor.images.map((image, index) => (
                        <div
                          key={index}
                          className="relative aspect-square rounded-lg overflow-hidden"
                        >
                          <Image
                            src={getImageSrc(image)}
                            alt={`${vendor.businessName} portfolio ${index + 1}`}
                            fill
                            className="object-cover hover:scale-110 transition-transform duration-300"
                            sizes="(max-width: 768px) 50vw, 33vw"
                            loading="lazy"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 bg-secondary rounded-lg">
                      <p className="text-muted-foreground">
                        No portfolio images available yet.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sidebar */}
            <aside className="bg-background rounded-lg p-6 space-y-6 lg:sticky lg:top-20 overflow-hidden">
              {/* Opening Status */}
              <div>
                <div className="mb-4">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    OPENING STATUS
                  </p>
                  <OpeningStatus schedule={schedule} />
                </div>

                {/* Map */}
                <div
                  className="rounded-lg overflow-hidden mb-3"
                  style={{ backgroundColor: "#F2EAE0" }}
                >
                  <SalonMap
                    latitude={
                      vendor.businessAddress?.coordinates?.latitude
                    }
                    longitude={
                      vendor.businessAddress?.coordinates?.longitude
                    }
                    name={vendor.businessName}
                    address={
                      [
                        vendor.businessAddress?.street,
                        vendor.businessAddress?.area,
                        vendor.businessAddress?.city,
                        vendor.businessAddress?.state,
                        vendor.businessAddress?.zipCode,
                      ]
                        .filter(Boolean)
                        .join(", ") || undefined
                    }
                    height="200px"
                  />
                </div>

                {/* Address */}
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-muted-foreground">
                      {vendor.businessAddress?.street && (
                        <>
                          {vendor.businessAddress.street}
                          <br />
                        </>
                      )}
                      {[
                        vendor.businessAddress?.city,
                        vendor.businessAddress?.state,
                        vendor.businessAddress?.zipCode,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Address not available"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Opening Hours */}
              <div
                style={{ backgroundColor: "#F2EAE0" }}
                className="rounded-lg p-4 mb-2"
              >
                <h3 className="text-base font-bold text-foreground mb-4">
                  Opening Hours
                </h3>
                <WeeklySchedule schedule={schedule} />
                <Button
                  className="w-full bg-primary hover:bg-primary/90 text-white mt-6 py-3 font-semibold"
                  onClick={() => {
                    if (services.length > 0) {
                      handleBookService(services[0]);
                    }
                  }}
                >
                  Book Appointment
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-3">
                  No payment required to book.
                </p>
              </div>

              {/* Coupons */}
              <div
                style={{ backgroundColor: "#F2EAE0" }}
                className="rounded-lg p-4"
              >
                <CouponDisplay
                  vendorId={vendorId}
                  vendorName={vendor.businessName}
                />
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Spacer for mobile bottom navigation */}
      <div className="h-20 lg:hidden" />

      <BottomNav />

      {/* Booking Dialog */}
      <Dialog open={isBookingDialogOpen} onOpenChange={setIsBookingDialogOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-[90vw] md:max-w-3xl lg:max-w-5xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto p-0">
          <div className="p-4 sm:p-6">
            <DialogHeader className="mb-4">
              <DialogTitle className="text-lg sm:text-xl md:text-2xl">
                Book {selectedService?.name}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Select date and time for your booking
              </DialogDescription>
            </DialogHeader>
            {selectedService && vendor && (
              <BookingForm
                service={{
                  _id: selectedService._id || selectedService.id,
                  name: selectedService.name,
                  description: selectedService.description || "",
                  price:
                    selectedService.priceValue ||
                    parseFloat(
                      selectedService.price.replace(/[^\d.]/g, ""),
                    ),
                  duration:
                    selectedService.durationInMinutes ||
                    parseInt(selectedService.duration),
                  category: selectedService.category || "Spa",
                }}
                vendor={{
                  _id: vendor._id,
                  businessName: vendor.businessName,
                  firstName: vendor.businessName,
                  lastName: "",
                }}
                onBack={() => setIsBookingDialogOpen(false)}
                onPaymentStart={() => setIsBookingDialogOpen(false)}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Helper Components ──────────────────────────────────────────────────────

function OpeningStatus({
  schedule,
}: {
  schedule: Record<string, { open: string; close: string } | null>;
}) {
  const now = new Date();
  const dayNames = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const today = dayNames[now.getDay()];
  const todaySchedule = schedule?.[today];

  if (
    todaySchedule &&
    typeof todaySchedule === "object" &&
    todaySchedule.open &&
    todaySchedule.close
  ) {
    const [openH, openM] = todaySchedule.open.split(":").map(Number);
    const [closeH, closeM] = todaySchedule.close.split(":").map(Number);
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const openMinutes = openH * 60 + (openM || 0);
    const closeMinutes = closeH * 60 + (closeM || 0);
    const isOpen =
      currentMinutes >= openMinutes && currentMinutes < closeMinutes;

    const formatTime = (h: number, m: number) => {
      const period = h >= 12 ? "PM" : "AM";
      const hour = h % 12 || 12;
      return m
        ? `${hour}:${String(m).padStart(2, "0")} ${period}`
        : `${hour} ${period}`;
    };

    return (
      <div className="flex items-center gap-2">
        <span
          className={`w-2 h-2 ${isOpen ? "bg-primary" : "bg-red-500"} rounded-full`}
        />
        <span
          className={`text-sm font-semibold ${isOpen ? "text-primary" : "text-red-600"}`}
        >
          {isOpen ? "Open Now" : "Closed"}
        </span>
        <span className="text-sm text-muted-foreground">
          {isOpen
            ? `• Closes ${formatTime(closeH, closeM || 0)}`
            : `• Opens ${formatTime(openH, openM || 0)}`}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="w-2 h-2 bg-muted-foreground rounded-full" />
      <span className="text-sm text-muted-foreground">
        Hours not available
      </span>
    </div>
  );
}

function WeeklySchedule({
  schedule,
}: {
  schedule: Record<string, { open: string; close: string } | null>;
}) {
  const days = [
    { key: "monday", label: "Monday" },
    { key: "tuesday", label: "Tuesday" },
    { key: "wednesday", label: "Wednesday" },
    { key: "thursday", label: "Thursday" },
    { key: "friday", label: "Friday" },
    { key: "saturday", label: "Saturday" },
    { key: "sunday", label: "Sunday" },
  ];
  const dayNames = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const todayKey = dayNames[new Date().getDay()];

  const formatTime = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const hour = h % 12 || 12;
    return m
      ? `${hour}:${String(m).padStart(2, "0")} ${period}`
      : `${hour} ${period}`;
  };

  if (!schedule) {
    return <p className="text-sm text-muted-foreground">Hours not available</p>;
  }

  return (
    <div className="space-y-3">
      {days.map(({ key, label }) => {
        const daySchedule = schedule[key];
        const isToday = key === todayKey;
        const hasHours =
          daySchedule &&
          typeof daySchedule === "object" &&
          daySchedule.open &&
          daySchedule.close;

        return (
          <div key={key} className="flex justify-between text-sm">
            <span
              className={
                isToday ? "text-primary font-medium" : "text-foreground"
              }
            >
              {label} {isToday && "(Today)"}
            </span>
            <span
              className={`font-medium ${isToday ? "text-primary" : "text-foreground"}`}
            >
              {hasHours
                ? `${formatTime(daySchedule.open)} - ${formatTime(daySchedule.close)}`
                : "Closed"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
