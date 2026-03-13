import { NextRequest, NextResponse } from "next/server";

// In-memory cache for geocode results — coordinates rarely change
const geocodeCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_SIZE = 500;

function getCacheKey(lat: string, lng: string): string {
  // Round to 3 decimal places (~111m precision) for cache hits on nearby coords
  // v2: cache version — bump this when parsing logic changes to invalidate stale entries
  const roundedLat = parseFloat(lat).toFixed(3);
  const roundedLng = parseFloat(lng).toFixed(3);
  return `v3:${roundedLat},${roundedLng}`;  // bump version to bust stale entries
}

/**
 * Reverse Geocoding API - Convert coordinates to address
 * GET /api/geocode/reverse?lat=19.0760&lng=72.8777
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");

    if (!lat || !lng) {
      return NextResponse.json(
        { error: "Latitude and longitude are required" },
        { status: 400 },
      );
    }

    // Check in-memory cache first
    const cacheKey = getCacheKey(lat, lng);
    const cached = geocodeCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(cached.data, {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
          "X-Cache": "HIT",
        },
      });
    }

    // Using OpenStreetMap Nominatim API (free, no API key required)
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;

    const response = await fetch(nominatimUrl, {
      headers: {
        "User-Agent": "Zynkio-Salon-Booking-App/1.0",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to reverse geocode coordinates" },
        { status: 500 },
      );
    }

    const data = await response.json();

    if (!data || !data.address) {
      return NextResponse.json(
        { error: "No address found for these coordinates" },
        { status: 404 },
      );
    }

    // Extract address components with robust fallback chains for Indian addresses.
    // IMPORTANT: In Indian OSM data the field semantics are:
    //   neighbourhood / residential  = specific colony / society  (e.g. "Suraj Nagar")
    //   suburb                        = broader zone / ward       (e.g. "Indore City")
    //   city_district                 = even broader zone
    // So neighbourhood/residential MUST be checked BEFORE suburb for the area field.
    // `residential` is NOT a road — it is a colony name and must NOT appear in the street chain.
    const a = data.address;

    // ── City (resolve first — needed for safety guards below) ─────────────────
    const city =
      a.city ||
      a.town ||
      a.village ||
      a.municipality ||
      a.county ||
      a.district ||
      "";

    // ── Street ────────────────────────────────────────────────────────────────
    // ONLY use actual road-type fields. `residential` is a colony name in Indian OSM
    // data — it must NOT appear here. No display_name fallback for street because
    // display_name[0] is usually the locality/colony name, not a road (causes
    // city name to appear in the street field when display_name starts with city).
    const roadName =
      a.road ||
      a.street ||
      a.pedestrian ||
      a.footway ||
      a.path ||
      a.cycleway ||
      a.unclassified ||
      a.service ||
      a.construction ||
      "";

    let street = [a.house_number || a.building, roadName].filter(Boolean).join(", ");

    // Safety guard: if street ended up equal to city, something went wrong — clear it.
    if (street && street === city) {
      console.warn("[reverse-geocode] ⚠️  street === city (%s), clearing street to prevent wrong value", city);
      street = "";
    }

    // ── Area / Locality ────────────────────────────────────────────────────────
    // Priority: most specific first (neighbourhood/residential = colony name like
    // "Suraj Nagar") → broadest last (suburb = ward/zone like "Indore City").
    // NEVER fall through to `city` for area.
    let area =
      a.neighbourhood ||
      a.residential ||
      a.suburb ||
      a.quarter ||
      a.hamlet ||
      a.city_district ||
      a.locality ||
      "";

    // If still empty, try extracting the first segment of display_name.
    // display_name is ordered most-specific → least-specific, so segment[0] is
    // typically the locality (e.g. "Suraj Nagar" in "Suraj Nagar, Indore, MP").
    // Only use this if it differs from city (prevents writing "Indore" as area).
    if (!area && data.display_name) {
      const dnSegments = data.display_name.split(",").map((s: string) => s.trim());
      const candidate = dnSegments[0] || "";
      if (candidate && candidate !== city) {
        area = candidate;
      }
    }

    // Safety guard: locality must never equal city.
    if (area && area === city) {
      console.warn("[reverse-geocode] ⚠️  area === city (%s), resetting area to empty", city);
      area = "";
    }

    // ── Postcode ──────────────────────────────────────────────────────────────
    // Nominatim always uses `postcode` — strip any spaces (e.g. "400 001" → "400001")
    const zipCode = (a.postcode || "").replace(/\s+/g, "");

    // Detailed debug logging
    console.warn("[reverse-geocode] FULL Nominatim address:", JSON.stringify(a));
    console.warn("[reverse-geocode] display_name:", data.display_name);
    console.warn("[reverse-geocode] Raw fields → neighbourhood=%s | residential=%s | suburb=%s | city_district=%s | road=%s | city=%s | postcode=%s",
      a.neighbourhood, a.residential, a.suburb, a.city_district, a.road, a.city, a.postcode);
    console.warn("[reverse-geocode] FINAL → street=%s | area=%s | city=%s | zipCode=%s",
      street || "(empty)", area || "(empty)", city || "(empty)", zipCode || "(empty)");

    const responseData = {
      success: true,
      address: {
        street,
        area,
        city,
        state: a.state || a.province || a.region || "",
        zipCode,
        country: a.country || "",
      },
      fullAddress: data.display_name,
      coordinates: {
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
      },
    };

    // Cache the result in memory
    if (geocodeCache.size >= MAX_CACHE_SIZE) {
      // Evict oldest entry
      const firstKey = geocodeCache.keys().next().value;
      if (firstKey) geocodeCache.delete(firstKey);
    }
    geocodeCache.set(cacheKey, { data: responseData, timestamp: Date.now() });

    return NextResponse.json(responseData, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
        "X-Cache": "MISS",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Internal server error",
        ...(process.env.NODE_ENV !== "production" && { details: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}
