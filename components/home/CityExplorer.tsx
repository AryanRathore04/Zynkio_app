"use client";

import { useRouter } from "next/navigation";
import type { Route } from "next";
import Link from "next/link";
import Image from "next/image";
import { AppScrollArea } from "@/components/ui/AppScrollArea";

interface CityData {
  city: string;
  count: number;
  avgRating: number;
}

const cityImages: Record<string, string> = {
  Bangalore:
    "https://images.unsplash.com/photo-1558431382-27e303142255?w=120&h=120&fit=crop",
  Chennai:
    "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?w=120&h=120&fit=crop",
  Delhi:
    "https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=120&h=120&fit=crop",
  Gurgaon:
    "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=120&h=120&fit=crop",
  Hyderabad:
    "https://images.unsplash.com/photo-1595658658481-d53d3f999875?w=120&h=120&fit=crop",
  Mumbai:
    "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=120&h=120&fit=crop",
  Pune: "https://images.unsplash.com/photo-1595658658481-d53d3f999875?w=120&h=120&fit=crop",
};

const defaultImage =
  "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=120&h=120&fit=crop";

interface CityExplorerProps {
  cities: CityData[];
}

/**
 * CityExplorer - Hybrid component
 * "Near me" requires client-side geolocation
 * City links use Link for better performance
 */
export function CityExplorer({ cities }: CityExplorerProps) {
  const router = useRouter();

  const handleNearMe = () => {
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          router.push(
            `/salons?lat=${latitude}&lng=${longitude}&nearby=1` as Route,
          );
        },
        () => {
          router.push("/salons?nearby=1" as Route);
        },
      );
    } else {
      router.push("/salons?nearby=1" as Route);
    }
  };

  return (
    <AppScrollArea
      orientation="horizontal"
      className="pb-2 -mx-4 px-4"
      scrollbarSize="thin"
    >
      <div className="flex gap-4 md:gap-3">
        {/* Near Me - Client-side geolocation */}
        <button
          className="flex-shrink-0 flex flex-col items-center group"
          onClick={handleNearMe}
        >
          <div className="w-16 h-16 md:w-20 md:h-20 rounded-xl md:rounded-2xl overflow-hidden mb-2 shadow-sm border-2 border-white group-hover:border-coral-300 transition-all">
            <Image
              src="https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=120&h=120&fit=crop"
              alt="Near me"
              width={80}
              height={80}
              priority={true}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
          </div>
          <span className="text-sm font-medium text-foreground group-hover:text-coral-600">
            Near me
          </span>
        </button>

        {/* City links - Use Link for instant navigation */}
        {cities.slice(0, 6).map((cityData, index) => (
          <Link
            key={cityData.city}
            href={`/salons?q=${encodeURIComponent(cityData.city)}`}
            className="flex-shrink-0 flex flex-col items-center group"
            prefetch={index < 3}
          >
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-xl md:rounded-2xl overflow-hidden mb-2 shadow-sm border-2 border-white group-hover:border-coral-300 transition-all">
              <Image
                src={cityImages[cityData.city] || defaultImage}
                alt={cityData.city}
                width={80}
                height={80}
                loading={index < 3 ? "eager" : "lazy"}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            </div>
            <span className="text-sm font-medium text-foreground group-hover:text-coral-600">
              {cityData.city}
            </span>
            <span className="text-xs text-muted-foreground">
              {cityData.count} salons
            </span>
          </Link>
        ))}
      </div>
    </AppScrollArea>
  );
}
