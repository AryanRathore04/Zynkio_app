"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { MapPin, RefreshCw } from "lucide-react";

// Lazy load Leaflet map — SSR-unsafe (uses window/document)
const LeafletMap = dynamic(
  () => import("./LeafletMap").then((mod) => mod.LeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-lg h-[200px] flex items-center justify-center">
        <div className="flex items-center gap-2 text-teal-600">
          <MapPin className="h-4 w-4 animate-pulse" />
          <span className="text-sm">Loading map...</span>
        </div>
      </div>
    ),
  },
);

interface SalonMapProps {
  /** Latitude of the salon */
  latitude?: number;
  /** Longitude of the salon */
  longitude?: number;
  /** Salon/business name */
  name?: string;
  /** Full address to display */
  address?: string;
  /** Height of the map container */
  height?: string;
}

/**
 * Map component for the salon/vendor profile page.
 * Lazy-loaded to avoid SSR issues and improve performance.
 * Shows a fallback message when coordinates are unavailable.
 * Auto-geocodes address as fallback when coordinates missing.
 */
export function SalonMap({
  latitude,
  longitude,
  name,
  address,
  height = "200px",
}: SalonMapProps) {
  const [geocodedCoords, setGeocodedCoords] = useState<{lat: number, lng: number} | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeFailed, setGeocodeFailed] = useState(false);

  // Use provided coords or geocoded fallback
  const effectiveLat = latitude && latitude !== 0 ? latitude : geocodedCoords?.lat;
  const effectiveLng = longitude && longitude !== 0 ? longitude : geocodedCoords?.lng;

  // Auto-geocode when coordinates missing but address available
  useEffect(() => {
    if ((latitude && latitude !== 0) || (longitude && longitude !== 0)) return;
    if (!address || geocoding || geocodedCoords || geocodeFailed) return;

    const geocodeAddress = async () => {
      setGeocoding(true);
      try {
        const res = await fetch(`/api/geocode/forward?address=${encodeURIComponent(address)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.latitude && data.longitude) {
            setGeocodedCoords({ lat: data.latitude, lng: data.longitude });
          } else {
            setGeocodeFailed(true);
          }
        } else {
          setGeocodeFailed(true);
        }
      } catch {
        setGeocodeFailed(true);
      } finally {
        setGeocoding(false);
      }
    };

    geocodeAddress();
  }, [latitude, longitude, address, geocoding, geocodedCoords, geocodeFailed]);

  // Show fallback when coordinates are missing and geocoding failed/unavailable
  if ((!effectiveLat || !effectiveLng) && !geocoding) {
    return (
      <div
        className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg flex items-center justify-center border border-gray-200"
        style={{ height }}
      >
        <div className="text-center px-4">
          <MapPin className="h-6 w-6 text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Location not available</p>
          {address && (
            <p className="text-xs text-gray-400 mt-1 max-w-[200px] truncate">{address}</p>
          )}
        </div>
      </div>
    );
  }

  // Show loading while geocoding
  if (geocoding) {
    return (
      <div
        className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-lg flex items-center justify-center"
        style={{ height }}
      >
        <div className="flex items-center gap-2 text-teal-600">
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span className="text-sm">Finding location...</span>
        </div>
      </div>
    );
  }

  return (
    <LeafletMap
      latitude={effectiveLat!}
      longitude={effectiveLng!}
      name={name}
      address={address}
      zoom={15}
      height={height}
      interactive={true}
    />
  );
}
