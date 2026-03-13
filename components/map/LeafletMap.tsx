"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet default marker icon issue in bundlers
const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

interface LeafletMapProps {
  /** Latitude of the marker */
  latitude: number;
  /** Longitude of the marker */
  longitude: number;
  /** Name shown in the popup */
  name?: string;
  /** Address shown in the popup */
  address?: string;
  /** Zoom level (default 15) */
  zoom?: number;
  /** Height of the map container */
  height?: string;
  /** Whether the map is interactive (draggable, zoomable) */
  interactive?: boolean;
  /** CSS class for the container */
  className?: string;
  /** Whether clicking the map sets a new position */
  clickable?: boolean;
  /** Callback when map is clicked (returns new coords) */
  onLocationSelect?: (coords: { latitude: number; longitude: number }) => void;
}

export function LeafletMap({
  latitude,
  longitude,
  name,
  address,
  zoom = 15,
  height = "200px",
  interactive = true,
  className = "",
  clickable = false,
  onLocationSelect,
}: LeafletMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Keep a ref to the latest onLocationSelect to avoid stale closure in map click handler
  const onLocationSelectRef = useRef(onLocationSelect);
  useEffect(() => {
    onLocationSelectRef.current = onLocationSelect;
  }, [onLocationSelect]);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Validate coordinates before creating map
    if (!isFinite(latitude) || !isFinite(longitude) || 
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      console.warn("LeafletMap: Invalid coordinates", { latitude, longitude });
      return;
    }

    const map = L.map(mapContainerRef.current, {
      center: [latitude, longitude],
      zoom,
      scrollWheelZoom: interactive,
      dragging: interactive,
      touchZoom: interactive,
      doubleClickZoom: interactive,
      boxZoom: interactive,
      keyboard: interactive,
      zoomControl: interactive,
      attributionControl: true,
      // Mobile performance optimizations
      fadeAnimation: true,
      zoomAnimation: true,
      markerZoomAnimation: true,
    } as L.MapOptions);

    // Use OpenStreetMap tiles (completely free)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      // Performance: enable cross-origin and error tiles
      crossOrigin: "anonymous",
      errorTileUrl: "",
    }).addTo(map);

    // Add marker
    const popupContent = buildPopupContent(name, address);
    const marker = L.marker([latitude, longitude], { icon: DefaultIcon }).addTo(
      map,
    );

    if (popupContent) {
      marker.bindPopup(popupContent);
    }

    // Click handler for location picking — uses ref to always call latest callback
    if (clickable) {
      map.on("click", (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        onLocationSelectRef.current?.({ latitude: lat, longitude: lng });
      });
    }

    mapRef.current = map;
    markerRef.current = marker;
    setMapReady(true);

    // Ensure map renders correctly after container is laid out
    // Use multiple invalidateSize calls to handle various rendering timings  
    const timers = [
      setTimeout(() => map.invalidateSize(), 100),
      setTimeout(() => map.invalidateSize(), 300),
      setTimeout(() => map.invalidateSize(), 800),
    ];

    // Also invalidate on resize for responsive layouts
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      timers.forEach(clearTimeout);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update marker position and popup when coordinates change
  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !mapReady) return;

    markerRef.current.setLatLng([latitude, longitude]);
    mapRef.current.setView([latitude, longitude], zoom);

    const popupContent = buildPopupContent(name, address);
    if (popupContent) {
      markerRef.current.setPopupContent(popupContent);
    }
  }, [latitude, longitude, name, address, zoom, mapReady]);

  return (
    <div
      ref={mapContainerRef}
      className={`rounded-lg overflow-hidden ${className}`}
      style={{ height, width: "100%" }}
    />
  );
}

function buildPopupContent(
  name?: string,
  address?: string,
): string | undefined {
  if (!name && !address) return undefined;
  let html = '<div class="text-sm">';
  if (name) {
    html += `<strong class="text-gray-900">${escapeHtml(name)}</strong>`;
  }
  if (address) {
    html += `<br/><span class="text-gray-600">${escapeHtml(address)}</span>`;
  }
  html += "</div>";
  return html;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
