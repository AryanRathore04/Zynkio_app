import { NextRequest, NextResponse } from "next/server";

// In-memory cache for forward geocode results
const forwardGeocodeCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_SIZE = 500;

/**
 * Forward Geocoding API - Convert address to coordinates
 * GET /api/geocode/forward?address=123 Main St, Mumbai, Maharashtra
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const address = searchParams.get("address");

    if (!address) {
      return NextResponse.json(
        { error: "Address is required" },
        { status: 400 },
      );
    }

    // Check cache
    const cacheKey = address.toLowerCase().trim();
    const cached = forwardGeocodeCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(cached.data, {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
          "X-Cache": "HIT",
        },
      });
    }

    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      address,
    )}&limit=3&addressdetails=1&countrycodes=in`;

    const response = await fetch(nominatimUrl, {
      headers: {
        "User-Agent": "Zynkio-Salon-Booking-App/1.0",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to geocode address" },
        { status: 500 },
      );
    }

    const data = await response.json();

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "No coordinates found for this address" },
        { status: 404 },
      );
    }

    const result = data[0];
    const a = result.address || {};

    // ── City (resolve first — needed for safety guards below) ────────────────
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
      console.warn("[forward-geocode] ⚠️  street === city (%s), clearing street", city);
      street = "";
    }

    // ── Area / Locality ───────────────────────────────────────────────────────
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
    // Only use this if it differs from city (prevents writing "Indore" as area).
    if (!area && result.display_name) {
      const dnSegments = result.display_name.split(",").map((s: string) => s.trim());
      const candidate = dnSegments[0] || "";
      if (candidate && candidate !== city) {
        area = candidate;
      }
    }

    // Safety guard: locality must never equal city.
    if (area && area === city) {
      console.warn("[forward-geocode] ⚠️  area === city (%s), resetting area to empty", city);
      area = "";
    }

    // Detailed debug logging
    console.warn("[forward-geocode] FULL Nominatim address:", JSON.stringify(a));
    console.warn("[forward-geocode] display_name:", result.display_name);
    console.warn("[forward-geocode] Raw fields → neighbourhood=%s | residential=%s | suburb=%s | city_district=%s | road=%s | city=%s | postcode=%s",
      a.neighbourhood, a.residential, a.suburb, a.city_district, a.road, a.city, a.postcode);
    console.warn("[forward-geocode] FINAL → street=%s | area=%s | city=%s",
      street || "(empty)", area || "(empty)", city || "(empty)");

    // ── Postcode ──────────────────────────────────────────────────────────────
    const zipCode = (a.postcode || "").replace(/\s+/g, "");

    const responseData = {
      success: true,
      coordinates: {
        latitude: parseFloat(result.lat),
        longitude: parseFloat(result.lon),
      },
      address: {
        street,
        area,
        city,
        state: a.state || a.province || a.region || "",
        zipCode,
        country: a.country || "",
      },
      fullAddress: result.display_name,
    };

    // Cache the result
    if (forwardGeocodeCache.size >= MAX_CACHE_SIZE) {
      const firstKey = forwardGeocodeCache.keys().next().value;
      if (firstKey) forwardGeocodeCache.delete(firstKey);
    }
    forwardGeocodeCache.set(cacheKey, { data: responseData, timestamp: Date.now() });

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
