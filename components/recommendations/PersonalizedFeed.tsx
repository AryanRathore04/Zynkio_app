"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { getImageSrc } from "@/lib/cloudfront-utils";
import { useAuth } from "@/hooks/useAuth";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useBehaviorTracking } from "@/hooks/useBehaviorTracking";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Star,
  MapPin,
  Clock,
  TrendingUp,
  ChevronRight,
  Repeat,
  Sparkles,
  Users,
  Eye,
  Zap,
  Calendar,
} from "lucide-react";

// ─── Types ──────────────────────────────────────────────────────────────────────

interface RecommendedItem {
  vendorId: string;
  businessName: string;
  profileImage?: string;
  rating: number;
  reviewCount: number;
  distance?: number;
  city?: string;
  matchScore: number;
  matchReasons: string[];
  services: Array<{
    id: string;
    name: string;
    price: number;
    category: string;
    duration?: number;
  }>;
  priceRange: { min: number; max: number };
  serviceType?: "home" | "in_store" | "both";
  bookingsToday?: number;
  slotsRemaining?: number;
  isHighDemand?: boolean;
  lastBookedService?: {
    serviceId: string;
    serviceName: string;
    lastDate: Date;
    price: number;
  };
}

interface RecommendationSection {
  id: string;
  title: string;
  subtitle?: string;
  type: string;
  items: RecommendedItem[];
  priority: number;
}

// ─── Section Icons ──────────────────────────────────────────────────────────────

const sectionIcons: Record<string, React.ReactNode> = {
  rebook: <Repeat className="h-5 w-5 text-green-600" />,
  recently_viewed: <Eye className="h-5 w-5 text-blue-600" />,
  recommended_for_you: <Sparkles className="h-5 w-5 text-purple-600" />,
  trending_nearby: <TrendingUp className="h-5 w-5 text-orange-600" />,
  similar_users: <Users className="h-5 w-5 text-pink-600" />,
  limited_offers: <Zap className="h-5 w-5 text-yellow-600" />,
  top_rated: <Star className="h-5 w-5 text-amber-500" />,
};

// ─── Main Component ─────────────────────────────────────────────────────────────

interface FallbackSalon {
  id: string;
  name: string;
  image: string;
  rating: number;
  reviewCount: number;
  location: string;
  priceRange: string;
}

interface PersonalizedFeedProps {
  fallbackSalons?: FallbackSalon[];
}

export function PersonalizedFeed({ fallbackSalons }: PersonalizedFeedProps = {}) {
  const { user } = useAuth();
  const { location } = useUserLocation();
  const { trackRecommendationClick } = useBehaviorTracking();
  const [sections, setSections] = useState<RecommendationSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadFeed = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);

      const params = new URLSearchParams();
      if (location?.latitude) params.set("lat", String(location.latitude));
      if (location?.longitude) params.set("lng", String(location.longitude));

      const res = await fetch(`/api/recommendations/feed?${params.toString()}`);
      const data = await res.json();

      if (data.success && data.data?.sections) {
        setSections(data.data.sections);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
    // Depend on stable primitives, not object reference
  }, [location?.latitude, location?.longitude]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  if (loading) return <FeedSkeleton />;
  if (error || sections.length === 0) {
    // Fallback: show top-rated salons if provided
    if (fallbackSalons && fallbackSalons.length > 0) {
      return (
        <section className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-500" />
              <div>
                <h2 className="text-lg font-bold text-foreground">Top Rated Near You</h2>
                <p className="text-sm text-muted-foreground">Discover highly rated salons</p>
              </div>
            </div>
            <Link
              href="/salons"
              className="text-sm text-primary hover:underline flex items-center gap-1"
            >
              View all <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory">
            {fallbackSalons.map((salon) => (
              <Link
                key={salon.id}
                href={`/salon/${salon.id}`}
                className="snap-start"
              >
                <Card className="w-[260px] sm:w-[280px] flex-shrink-0 overflow-hidden hover:shadow-lg transition-all duration-200 border hover:border-primary/20 group">
                  <div className="relative h-36 bg-muted">
                    <Image
                      src={salon.image}
                      alt={salon.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      sizes="280px"
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.srcset = "";
                        target.src = "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=300&fit=crop";
                      }}
                    />
                    <Badge className="absolute top-2 right-2 bg-amber-500/90 text-white text-xs">
                      <Star className="h-3 w-3 mr-0.5 fill-white" />
                      {salon.rating.toFixed(1)}
                    </Badge>
                  </div>
                  <CardContent className="p-3 space-y-1.5">
                    <h3 className="font-semibold text-sm line-clamp-1 group-hover:text-primary transition-colors">
                      {salon.name}
                    </h3>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span className="line-clamp-1">{salon.location}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-muted-foreground">({salon.reviewCount} bookings)</span>
                      <span className="text-sm font-semibold text-primary">From {salon.priceRange}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      );
    }
    return null;
  }

  return (
    <div className="space-y-8 py-4">
      {sections.map((section) => (
        <FeedSection
          key={section.id}
          section={section}
          onItemClick={(item) => {
            trackRecommendationClick(item.vendorId, item.businessName, section.type);
          }}
        />
      ))}
    </div>
  );
}

// ─── Feed Section ───────────────────────────────────────────────────────────────

function FeedSection({
  section,
  onItemClick,
}: {
  section: RecommendationSection;
  onItemClick: (item: RecommendedItem) => void;
}) {
  return (
    <section className="container mx-auto px-4">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {sectionIcons[section.type] || <Sparkles className="h-5 w-5" />}
          <div>
            <h2 className="text-lg font-bold text-foreground">{section.title}</h2>
            {section.subtitle && (
              <p className="text-sm text-muted-foreground">{section.subtitle}</p>
            )}
          </div>
        </div>
        <Link
          href="/salons"
          className="text-sm text-primary hover:underline flex items-center gap-1"
        >
          View all <ChevronRight className="h-3 w-3" />
        </Link>
      </div>

      {/* Rebook cards (special layout) */}
      {section.type === "rebook" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {section.items.map((item) => (
            <RebookCard key={item.vendorId} item={item} onClick={() => onItemClick(item)} />
          ))}
        </div>
      ) : (
        /* Standard horizontal scroll */
        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory">
          {section.items.map((item) => (
            <RecommendationCard
              key={item.vendorId}
              item={item}
              sectionType={section.type}
              onClick={() => onItemClick(item)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Standard Recommendation Card ───────────────────────────────────────────────

function RecommendationCard({
  item,
  sectionType,
  onClick,
}: {
  item: RecommendedItem;
  sectionType: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={`/salon/${item.vendorId}`}
      onClick={onClick}
      className="snap-start"
    >
      <Card className="w-[260px] sm:w-[280px] flex-shrink-0 overflow-hidden hover:shadow-lg transition-all duration-200 border hover:border-primary/20 group">
        {/* Image */}
        <div className="relative h-36 bg-muted">
          {item.profileImage ? (
            <Image
              src={getImageSrc(item.profileImage)}
              alt={item.businessName}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="280px"
              onError={(e) => {
                const target = e.currentTarget;
                target.srcset = "";
                target.src = "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=300&fit=crop";
              }}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
              <span className="text-3xl">💇</span>
            </div>
          )}

          {/* Trust badges */}
          <div className="absolute top-2 left-2 flex gap-1">
            {item.isHighDemand && (
              <Badge className="bg-red-500/90 text-white text-xs px-1.5 py-0.5">
                <TrendingUp className="h-3 w-3 mr-0.5" />
                High Demand
              </Badge>
            )}
            {item.bookingsToday && item.bookingsToday > 0 && (
              <Badge className="bg-blue-500/90 text-white text-xs px-1.5 py-0.5">
                {item.bookingsToday} booked today
              </Badge>
            )}
          </div>

          {/* Match score */}
          {sectionType === "recommended_for_you" && item.matchScore > 0.6 && (
            <Badge className="absolute top-2 right-2 bg-purple-600/90 text-white text-xs">
              {Math.round(item.matchScore * 100)}% match
            </Badge>
          )}
        </div>

        <CardContent className="p-3 space-y-2">
          {/* Name & Location */}
          <div>
            <h3 className="font-semibold text-sm line-clamp-1 group-hover:text-primary transition-colors">
              {item.businessName}
            </h3>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
              {item.city && (
                <span className="flex items-center gap-0.5">
                  <MapPin className="h-3 w-3" />
                  {item.city}
                </span>
              )}
              {item.distance !== undefined && (
                <span>{item.distance.toFixed(1)} km</span>
              )}
            </div>
          </div>

          {/* Rating & Price */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="text-sm font-medium">{(item.rating || 0).toFixed(1)}</span>
              <span className="text-xs text-muted-foreground">
                ({item.reviewCount})
              </span>
            </div>
            <span className="text-sm font-semibold text-primary">
              {item.priceRange.min > 0
                ? `₹${item.priceRange.min}${item.priceRange.max > item.priceRange.min ? "+" : ""}`
                : "View prices"}
            </span>
          </div>

          {/* Match reason */}
          {item.matchReasons?.[0] && (
            <p className="text-xs text-muted-foreground line-clamp-1 italic">
              {item.matchReasons[0]}
            </p>
          )}

          {/* Services preview */}
          {item.services.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {item.services.slice(0, 2).map((s) => (
                <Badge key={s.id} variant="secondary" className="text-xs px-1.5 py-0">
                  {s.name}
                </Badge>
              ))}
              {item.services.length > 2 && (
                <Badge variant="secondary" className="text-xs px-1.5 py-0">
                  +{item.services.length - 2}
                </Badge>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

// ─── Rebook Card (1-Click Rebook) ───────────────────────────────────────────────

function RebookCard({
  item,
  onClick,
}: {
  item: RecommendedItem;
  onClick: () => void;
}) {
  const lastService = item.lastBookedService;
  const daysSince = lastService
    ? Math.floor((Date.now() - new Date(lastService.lastDate).getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  return (
    <Card className="overflow-hidden hover:shadow-md transition-all border hover:border-green-200 group">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          {/* Vendor image */}
          <div className="relative h-14 w-14 rounded-lg overflow-hidden bg-muted flex-shrink-0">
            {item.profileImage ? (
              <Image
                src={getImageSrc(item.profileImage)}
                alt={item.businessName}
                fill
                className="object-cover"
                sizes="56px"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.srcset = "";
                  target.src = "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=56&h=56&fit=crop";
                }}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-green-100 to-green-50 flex items-center justify-center">
                <Repeat className="h-5 w-5 text-green-600" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm line-clamp-1">{item.businessName}</h3>
            {lastService && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {lastService.serviceName} · ₹{lastService.price}
              </p>
            )}
            {daysSince > 0 && (
              <p className="text-xs text-orange-600 mt-0.5 font-medium">
                <Clock className="h-3 w-3 inline mr-0.5" />
                {daysSince} days since last visit
              </p>
            )}
          </div>

          <Link href={`/salon/${item.vendorId}`} onClick={onClick}>
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white flex-shrink-0"
            >
              <Calendar className="h-3.5 w-3.5 mr-1" />
              Rebook
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Skeleton ───────────────────────────────────────────────────────────────────

function FeedSkeleton() {
  return (
    <div className="space-y-8 py-4">
      {[1, 2].map((i) => (
        <div key={i} className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="h-5 w-5 bg-muted rounded animate-pulse" />
            <div className="h-5 w-32 bg-muted rounded animate-pulse" />
          </div>
          <div className="flex gap-4 overflow-hidden">
            {[1, 2, 3, 4].map((j) => (
              <div
                key={j}
                className="w-[260px] flex-shrink-0 bg-muted rounded-lg animate-pulse"
                style={{ height: "240px" }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default PersonalizedFeed;
