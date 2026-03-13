"use client";
import { memo, useState, useCallback } from "react";
import { Star, MapPin, Heart, Store, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";

interface ServiceCardProps {
  id: string;
  name: string;
  image: string;
  rating: number;
  reviewCount: number;
  location: string;
  services: string[];
  priceRange: string;
  isOpen?: boolean;
  serviceType?: "home" | "in_store" | "both";
  className?: string;
  onClick?: () => void;
  priority?: boolean;
}

// Memoized ServiceCard to prevent unnecessary re-renders
export const ServiceCard = memo(function ServiceCard({
  id,
  name,
  image,
  rating,
  reviewCount,
  location,
  services,
  priceRange,
  isOpen = true,
  serviceType,
  className,
  onClick,
  priority = false,
}: ServiceCardProps) {
  const [isLiked, setIsLiked] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const handleLike = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsLiked((prev) => !prev);
  }, []);

  const serviceTypeLabel =
    serviceType === "home"
      ? "Home Service"
      : serviceType === "both"
      ? "Home & Store"
      : "In-store";

  const ServiceTypeIcon = serviceType === "home" ? Home : Store;

  const outerClasses = cn(
    "group flex flex-col bg-[#F2EBE1] rounded-[1.25rem] overflow-hidden border border-[#CDBEAB]/30 shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all duration-300",
    className,
  );

  const cardContent = (
    <>
      {/* Image */}
      <div className="relative h-52 overflow-hidden bg-accent">
        <Image
          src={image}
          alt={name}
          fill
          priority={priority}
          loading={priority ? "eager" : "lazy"}
          className={cn(
            "object-cover transition-transform duration-700",
            imageLoaded ? "group-hover:scale-105" : "opacity-0",
          )}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          onLoad={() => setImageLoaded(true)}
          placeholder="blur"
          blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMCwsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAKAAoDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABgcI/8QAIxAAAQMDBAMBAAAAAAAAAAAAAQIDBAUGEQAHEiEIE0Ex/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAcEQACAgIDAAAAAAAAAAAAAAABAgADETEhQVH/2gAMAwEAAhEDEEEwCfy9T7ej2fOmTFQ2IbMd9+S4lPIttJQSSQPpwBn+1A7kv2g3JdVVrkGQ25TZM2RIjpcSlS0NrWVJCiD0cE/xp/uFXG7ivWu1ppLYjyqnLktbRnCCpasf3Hv+YFQoXFqQ3QoMz/Z/9k="
        />

        {/* Skeleton while loading */}
        {!imageLoaded && (
          <div className="absolute inset-0 bg-accent animate-pulse" />
        )}

        {/* Rating badge */}
        <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-bold shadow-sm text-[#433D35]">
          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500 shrink-0" />
          <span>{rating}</span>
          <span className="text-[#7A7267] font-normal">({reviewCount})</span>
        </div>

        {/* Service type badge */}
        <div className="absolute top-4 left-4 px-2.5 py-1 rounded-lg bg-primary text-xs font-bold text-primary-foreground flex items-center gap-1 shadow-sm">
          <ServiceTypeIcon className="h-3.5 w-3.5 shrink-0" />
          {serviceTypeLabel}
        </div>

        {/* Favorite button — existing logic preserved */}
        <button
          className={cn(
            "absolute bottom-4 right-4 p-2 rounded-full backdrop-blur-md transition-colors",
            isLiked
              ? "bg-white text-red-500"
              : "bg-white/30 text-white hover:bg-white hover:text-red-500",
          )}
          onClick={handleLike}
          aria-label={isLiked ? "Remove from favorites" : "Add to favorites"}
        >
          <Heart className={cn("h-5 w-5", isLiked ? "fill-red-500" : "fill-none")} />
        </button>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-1">
        {/* Name & location */}
        <div className="mb-2">
          <h3 className="font-bold text-lg text-[#433D35] line-clamp-1 leading-tight">
            {name}
          </h3>
          <p className="text-sm text-[#7A7267] flex items-center gap-1 mt-1 font-medium">
            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="line-clamp-1">{location}</span>
          </p>
        </div>

        {/* Services */}
        <div className="flex gap-2 mb-4 flex-wrap">
          {services.slice(0, 3).map((service, index) => (
            <span
              key={index}
              className="px-2.5 py-1 bg-[#CDBEAB]/20 rounded-lg text-xs font-bold text-[#7A7267]"
            >
              {service}
            </span>
          ))}
          {services.length > 3 && (
            <span className="px-2.5 py-1 bg-[#CDBEAB]/20 rounded-lg text-xs font-bold text-[#7A7267]">
              +{services.length - 3}
            </span>
          )}
        </div>

        {/* Pricing */}
        <div className="mb-4 text-sm font-semibold text-primary">
          Starting from {priceRange}
        </div>

        {/* Footer */}
        <div className="mt-auto pt-4 border-t border-[#CDBEAB]/20 flex items-center justify-between gap-2">
          <div className="text-xs text-[#7A7267] font-medium">
            {isOpen ? (
              <>
                Next:{" "}
                <span className="font-bold text-primary">Available Now</span>
              </>
            ) : (
              <span className="font-bold text-red-400">Fully booked today</span>
            )}
          </div>

          {/* Book Now — booking navigation logic preserved by parent Link/onClick */}
          <span className="shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-[0.75rem] text-sm font-bold transition-colors shadow-sm cursor-pointer">
            Book Now
          </span>
        </div>
      </div>
    </>
  );

  // If onClick is provided, use a div with onClick — existing routing logic preserved
  if (onClick) {
    return (
      <div className={outerClasses} onClick={onClick}>
        {cardContent}
      </div>
    );
  }

  // Default: Link for navigation with prefetching — existing routing logic preserved
  return (
    <Link href={`/salon/${id}`} className={outerClasses} prefetch={false}>
      {cardContent}
    </Link>
  );
});
