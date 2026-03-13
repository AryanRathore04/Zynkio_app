import { NextRequest, NextResponse } from "next/server";
import { verifyAuth, rateLimitFallback } from "@/lib/middleware";
import { SmartRecommendationEngine } from "@/lib/smart-recommendation-engine";
import { serverLogger as logger } from "@/lib/logger";
import { recommendationCache, CacheKeys, CacheTTL } from "@/lib/recommendation-cache";

// ─── Homepage Feed API ──────────────────────────────────────────────────────────
// Returns personalized recommendation sections for the homepage.
// Works for both authenticated and anonymous users.
// Rate-limited per user/IP.
// ────────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");

    // Try auth but don't require it
    let user: any = null;
    try {
      user = await verifyAuth(request);
    } catch {
      // Anonymous user — that's fine
    }

    // Rate limit by user or IP
    const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
    const identifier = user?.id || ip;
    if (!rateLimitFallback(`feed:${identifier}`)) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429 },
      );
    }

    // Validate coordinates if provided
    const parsedLat = lat ? parseFloat(lat) : NaN;
    const parsedLng = lng ? parseFloat(lng) : NaN;
    const validCoords = !isNaN(parsedLat) && !isNaN(parsedLng) &&
      Math.abs(parsedLat) <= 90 && Math.abs(parsedLng) <= 180;

    const context = {
      userId: user?.id,
      isAuthenticated: !!user,
      currentLocation: validCoords
        ? { latitude: parsedLat, longitude: parsedLng }
        : undefined,
      sessionId: request.headers.get("x-session-id")?.substring(0, 64) || undefined,
      device: (["mobile", "tablet", "desktop"].includes(request.headers.get("x-device") || "")
        ? request.headers.get("x-device") : "desktop") as "mobile" | "tablet" | "desktop",
    };

    // Use cache for feed results
    const cacheKey = user?.id
      ? CacheKeys.homeFeed(user.id)
      : validCoords
        ? CacheKeys.homeFeedAnon(parsedLat, parsedLng)
        : "feed:anon:default";

    const sections = await recommendationCache.getOrSet(
      cacheKey,
      () => SmartRecommendationEngine.getHomepageFeed(context),
      CacheTTL.FEED
    );

    return NextResponse.json(
      {
        success: true,
        data: {
          sections,
          isPersonalized: !!user,
          generatedAt: new Date().toISOString(),
        },
      },
      {
        headers: {
          "Cache-Control": user
            ? "private, max-age=60, stale-while-revalidate=120"
            : "public, max-age=120, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    logger.error("Error generating homepage feed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to load recommendations" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    const body = await request.json();

    // Validate currentLocation if provided
    const currentLocation = body.currentLocation &&
      typeof body.currentLocation.latitude === "number" &&
      typeof body.currentLocation.longitude === "number" &&
      Math.abs(body.currentLocation.latitude) <= 90 &&
      Math.abs(body.currentLocation.longitude) <= 180
        ? { latitude: body.currentLocation.latitude, longitude: body.currentLocation.longitude }
        : undefined;

    // Rate limit by user
    if (!rateLimitFallback(`feed-post:${user.id}`)) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429 },
      );
    }

    const context = {
      userId: user.id,
      isAuthenticated: true,
      currentLocation,
    };

    const sections = await SmartRecommendationEngine.getHomepageFeed(context);

    return NextResponse.json({
      success: true,
      data: {
        sections,
        isPersonalized: true,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    logger.error("Error generating homepage feed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to load recommendations" },
      { status: 500 },
    );
  }
}
