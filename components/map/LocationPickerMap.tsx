"use client";

import { useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

// Lazy load Leaflet map — SSR-unsafe
const LeafletMap = dynamic(
  () => import("./LeafletMap").then((mod) => mod.LeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg h-[250px] flex items-center justify-center">
        <div className="flex items-center gap-2 text-blue-600">
          <MapPin className="h-4 w-4 animate-pulse" />
          <span className="text-sm">Loading map...</span>
        </div>
      </div>
    ),
  },
);

interface LocationPickerMapProps {
  /** Current latitude (null if not yet set) */
  latitude?: number | null;
  /** Current longitude (null if not yet set) */
  longitude?: number | null;
  /** Callback when user clicks map to select location */
  onLocationSelect: (coords: { latitude: number; longitude: number }) => void;
  /** Height of the map */
  height?: string;
}

/**
 * Interactive map for vendor dashboard — click to select location.
 * Defaults to center of India (20.5937, 78.9629) when no coordinates set.
 * Debounces click events to prevent spamming geocoding API.
 */
export function LocationPickerMap({
  latitude,
  longitude,
  onLocationSelect,
  height = "250px",
}: LocationPickerMapProps) {
  // Default to center of India if coords not set
  const lat = latitude && latitude !== 0 ? latitude : 20.5937;
  const lng = longitude && longitude !== 0 ? longitude : 78.9629;
  const defaultZoom = latitude && latitude !== 0 ? 15 : 5;

  // Debounce click handler to prevent rapid geocoding calls
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedLocationSelect = useCallback(
    (coords: { latitude: number; longitude: number }) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        onLocationSelect(coords);
      }, 300);
    },
    [onLocationSelect],
  );

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Click on the map to set your exact location
      </p>
      <LeafletMap
        latitude={lat}
        longitude={lng}
        zoom={defaultZoom}
        height={height}
        interactive={true}
        clickable={true}
        onLocationSelect={debouncedLocationSelect}
        name="Your Business Location"
      />
    </div>
  );
}
