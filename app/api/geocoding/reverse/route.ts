import { NextRequest, NextResponse } from "next/server";

/**
 * Server-side reverse geocoding API
 *
 * Benefits:
 * 1. No CORS issues (server-to-server)
 * 2. Can use multiple fallback APIs
 * 3. Can cache results on server
 * 4. Hides API keys from client
 */

// Simple in-memory cache for reverse geocoding results
const geocodeCache = new Map<string, { name: string; timestamp: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");

    if (!lat || !lng) {
      return NextResponse.json(
        { success: false, error: "Missing lat or lng parameter" },
        { status: 400 },
      );
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);

    if (isNaN(latitude) || isNaN(longitude)) {
      return NextResponse.json(
        { success: false, error: "Invalid coordinates" },
        { status: 400 },
      );
    }

    // Check cache first
    const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    const cached = geocodeCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json({
        success: true,
        data: { locationName: cached.name, cached: true },
      });
    }

    // Try multiple APIs in order of preference
    let locationName: string | null = null;
    let country: string | null = null;

    // API 1: BigDataCloud (free, no API key)
    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
        {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(5000), // 5 second timeout
        },
      );

      if (response.ok) {
        const data = await response.json();
        country = data.countryCode || data.countryName || "";

        // Only process if country is India (IN)
        if (country === "IN" || country === "India") {
          const city = data.city || data.locality || "";
          const state = data.principalSubdivision || "";

          if (city && state && city !== state) {
            locationName = `${city}, ${state}`;
          } else if (city) {
            locationName = city;
          } else if (state) {
            locationName = state;
          }
        } else {
          console.warn(`Non-India location detected: ${country}`);
        }
      }
    } catch (error) {
      console.warn("BigDataCloud API failed:", error);
    }

    // API 2: Nominatim (OpenStreetMap) - fallback
    if (!locationName) {
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10`,
          {
            headers: {
              Accept: "application/json",
              "User-Agent": "Zynkio/1.0", // Required by Nominatim
            },
            signal: AbortSignal.timeout(5000),
          },
        );

        if (response.ok) {
          const data = await response.json();
          const address = data.address || {};
          const nominatimCountry =
            address.country_code || address.country || "";

          // Only process if country is India
          if (
            nominatimCountry.toLowerCase() === "in" ||
            nominatimCountry.toLowerCase() === "india"
          ) {
            const city =
              address.city ||
              address.town ||
              address.village ||
              address.municipality ||
              "";
            const state = address.state || "";

            if (city && state) {
              locationName = `${city}, ${state}`;
            } else if (city) {
              locationName = city;
            } else if (state) {
              locationName = state;
            } else if (data.display_name) {
              // Use first part of display name
              locationName = data.display_name.split(",")[0];
            }

            country = "IN";
          } else {
            console.warn(
              `Non-India location in Nominatim: ${nominatimCountry}`,
            );
          }
        }
      } catch (error) {
        console.warn("Nominatim API failed:", error);
      }
    }

    // Extract normalized location data (city, state) - only if India
    let normalizedCity = "";
    let normalizedState = "";

    // Only extract if we confirmed it's India
    if (country === "IN" || country === "India") {
      try {
        const response = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
          {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(5000),
          },
        );

        if (response.ok) {
          const data = await response.json();
          normalizedCity = data.city || data.locality || "";
          normalizedState = data.principalSubdivision || "";
        }
      } catch (error) {
        console.warn("Failed to get normalized location:", error);
      }
    }

    // If no location found (non-India or API failure), return null
    // This prevents defaulting to US locations
    if (!locationName) {
      return NextResponse.json({
        success: true,
        data: {
          locationName: null,
          city: "",
          state: "",
          country: country || "Unknown",
          coordinates: { latitude, longitude },
          message: "Location outside service area or detection failed",
        },
      });
    }

    // Cache the result if we got one
    if (locationName) {
      geocodeCache.set(cacheKey, {
        name: locationName,
        timestamp: Date.now(),
      });

      // Limit cache size
      if (geocodeCache.size > 1000) {
        const firstKey = geocodeCache.keys().next().value;
        if (firstKey) geocodeCache.delete(firstKey);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        locationName: locationName || null,
        city: normalizedCity,
        state: normalizedState,
        country: country || "IN",
        coordinates: { latitude, longitude },
      },
    });
  } catch (error: any) {
    console.error("Reverse geocoding error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to reverse geocode" },
      { status: 500 },
    );
  }
}
