/**
 * Client-side geocoding utilities using the existing /api/geocode endpoints.
 * Uses Nominatim (OpenStreetMap) via the server-side API routes — completely free.
 */

export interface GeocodingResult {
  latitude: number;
  longitude: number;
  fullAddress?: string;
}

/**
 * Forward geocode: Convert an address string to coordinates.
 * Uses /api/geocode/forward which proxies to Nominatim (OSM).
 */
export async function forwardGeocode(
  address: string,
): Promise<GeocodingResult | null> {
  if (!address || address.trim().length < 3) return null;

  try {
    const res = await fetch(
      `/api/geocode/forward?address=${encodeURIComponent(address.trim())}`,
    );
    if (!res.ok) return null;

    const data = await res.json();
    if (data.success && data.coordinates) {
      return {
        latitude: data.coordinates.latitude,
        longitude: data.coordinates.longitude,
        fullAddress: data.fullAddress,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Reverse geocode: Convert coordinates to an address.
 * Uses /api/geocode/reverse which proxies to Nominatim (OSM).
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<{
  street: string;
  area: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  fullAddress: string;
} | null> {
  try {
    const res = await fetch(
      `/api/geocode/reverse?lat=${latitude}&lng=${longitude}`,
    );
    if (!res.ok) return null;

    const data = await res.json();
    if (data.success && data.address) {
      return {
        street: data.address.street || "",
        area: data.address.area || "",
        city: data.address.city || "",
        state: data.address.state || "",
        zipCode: data.address.zipCode || "",
        country: data.address.country || "",
        fullAddress: data.fullAddress || "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Build a geocodable address string from structured address fields.
 */
export function buildAddressString(parts: {
  street?: string;
  area?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}): string {
  return [parts.street, parts.area, parts.city, parts.state, parts.zipCode, parts.country]
    .filter(Boolean)
    .join(", ");
}

/**
 * Auto-geocode: Given address fields, return coordinates.
 * Tries to convert the structured address into lat/lng.
 */
export async function autoGeocodeAddress(parts: {
  street?: string;
  area?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}): Promise<GeocodingResult | null> {
  const addressString = buildAddressString(parts);
  if (addressString.length < 5) return null;
  return forwardGeocode(addressString);
}
