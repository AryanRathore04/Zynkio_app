import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";

// ─── Activity Tracking API ──────────────────────────────────────────────────────
// Receives batched behavior events from the client.
// Validates and stores them in the UserActivity collection.
// Rate limited: max 50 events per request.
// ────────────────────────────────────────────────────────────────────────────────

const VALID_ACTIVITY_TYPES = [
  "page_view",
  "store_view",
  "service_view",
  "search",
  "filter_applied",
  "booking_created",
  "booking_completed",
  "booking_cancelled",
  "coupon_used",
  "favorite_added",
  "favorite_removed",
  "review_submitted",
  "share",
  "rebook_clicked",
  "recommendation_clicked",
  "notification_opened",
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, sessionId, device, events } = body;

    // Basic validation FIRST (uniform response regardless of auth state)
    if (!userId || !sessionId || !Array.isArray(events)) {
      return NextResponse.json({ success: false, tracked: 0 });
    }

    // Rate limit: max 50 events per batch
    if (events.length > 50) {
      return NextResponse.json({ success: false, tracked: 0 });
    }

    // Body size check — prevent oversized payloads
    const bodySize = JSON.stringify(body).length;
    if (bodySize > 100_000) {
      return NextResponse.json({ success: false, tracked: 0 });
    }

    // SECURITY: Verify the authenticated user matches the userId being tracked.
    // This prevents users from spoofing activity for other users.
    let authenticatedUser: any = null;
    try {
      authenticatedUser = await verifyAuth(req);
    } catch {
      // Not authenticated — reject tracking (only auth users are tracked)
      return NextResponse.json({ success: false, tracked: 0 });
    }

    if (!authenticatedUser || authenticatedUser.id !== userId) {
      // Silent reject — don't reveal auth state
      return NextResponse.json({ success: false, tracked: 0 });
    }

    // Rate limit per user
    const { rateLimitFallback } = await import("@/lib/middleware");
    if (!rateLimitFallback(`track:${authenticatedUser.id}`)) {
      return NextResponse.json({ success: false, tracked: 0 });
    }

    // Filter valid events only
    const validEvents = events
      .filter((e: any) => VALID_ACTIVITY_TYPES.includes(e.activityType))
      .map((event: any) => ({
        userId,
        sessionId: String(sessionId).substring(0, 64),
        activityType: event.activityType,
        targetType: event.targetType || undefined,
        targetId: event.targetId ? String(event.targetId).substring(0, 50) : undefined,
        targetName: event.targetName ? String(event.targetName).substring(0, 200) : undefined,
        context: {
          page: event.context?.page ? String(event.context.page).substring(0, 500) : undefined,
          referrer: event.context?.referrer ? String(event.context.referrer).substring(0, 500) : undefined,
          device: ["mobile", "tablet", "desktop"].includes(device) ? device : "desktop",
        },
        serviceData: event.serviceData
          ? {
              category: event.serviceData.category ? String(event.serviceData.category).substring(0, 100) : undefined,
              price: typeof event.serviceData.price === "number" ? Number(event.serviceData.price) : undefined,
              duration: typeof event.serviceData.duration === "number" ? Number(event.serviceData.duration) : undefined,
              serviceType: event.serviceData.serviceType ? String(event.serviceData.serviceType).substring(0, 20) : undefined,
            }
          : undefined,
        searchData: event.searchData
          ? {
              query: event.searchData.query ? String(event.searchData.query).substring(0, 200) : undefined,
              filters: event.searchData.filters ? {
                gender: typeof event.searchData.filters.gender === "string" ? event.searchData.filters.gender.substring(0, 20) : undefined,
                city: typeof event.searchData.filters.city === "string" ? event.searchData.filters.city.substring(0, 100) : undefined,
                state: typeof event.searchData.filters.state === "string" ? event.searchData.filters.state.substring(0, 100) : undefined,
                category: typeof event.searchData.filters.category === "string" ? event.searchData.filters.category.substring(0, 100) : undefined,
                minRating: typeof event.searchData.filters.minRating === "number" ? event.searchData.filters.minRating : undefined,
                maxPrice: typeof event.searchData.filters.maxPrice === "number" ? event.searchData.filters.maxPrice : undefined,
                minPrice: typeof event.searchData.filters.minPrice === "number" ? event.searchData.filters.minPrice : undefined,
                serviceType: typeof event.searchData.filters.serviceType === "string" ? event.searchData.filters.serviceType.substring(0, 20) : undefined,
                sortBy: typeof event.searchData.filters.sortBy === "string" ? event.searchData.filters.sortBy.substring(0, 30) : undefined,
              } : undefined,
              resultsCount: typeof event.searchData.resultsCount === "number" ? event.searchData.resultsCount : undefined,
              resultClicked: typeof event.searchData.resultClicked === "boolean" ? event.searchData.resultClicked : undefined,
              clickedPosition: typeof event.searchData.clickedPosition === "number" ? event.searchData.clickedPosition : undefined,
            }
          : undefined,
        bookingData: event.bookingData
          ? {
              bookingId: event.bookingData.bookingId ? String(event.bookingData.bookingId).substring(0, 50) : undefined,
              vendorId: event.bookingData.vendorId ? String(event.bookingData.vendorId).substring(0, 50) : undefined,
              serviceId: event.bookingData.serviceId ? String(event.bookingData.serviceId).substring(0, 50) : undefined,
              totalPrice: typeof event.bookingData.totalPrice === "number" ? event.bookingData.totalPrice : undefined,
              timeOfDay: ["morning", "afternoon", "evening", "night"].includes(event.bookingData.timeOfDay)
                ? event.bookingData.timeOfDay : undefined,
              dayOfWeek: typeof event.bookingData.dayOfWeek === "number" && event.bookingData.dayOfWeek >= 0 && event.bookingData.dayOfWeek <= 6
                ? event.bookingData.dayOfWeek : undefined,
              isHomeService: typeof event.bookingData.isHomeService === "boolean" ? event.bookingData.isHomeService : undefined,
              couponCode: event.bookingData.couponCode ? String(event.bookingData.couponCode).substring(0, 50) : undefined,
              cancellationReason: event.bookingData.cancellationReason ? String(event.bookingData.cancellationReason).substring(0, 500) : undefined,
            }
          : undefined,
        location: event.location
          ? {
              city: event.location.city ? String(event.location.city).substring(0, 100) : undefined,
              state: event.location.state ? String(event.location.state).substring(0, 100) : undefined,
              coordinates: event.location.coordinates
                ? {
                    latitude: typeof event.location.coordinates.latitude === "number" ? event.location.coordinates.latitude : undefined,
                    longitude: typeof event.location.coordinates.longitude === "number" ? event.location.coordinates.longitude : undefined,
                  }
                : undefined,
            }
          : undefined,
        engagement: event.engagement
          ? {
              dwellTimeMs: typeof event.engagement.dwellTimeMs === "number" ? Math.min(event.engagement.dwellTimeMs, 3600000) : undefined,
              scrollDepth: typeof event.engagement.scrollDepth === "number" ? Math.min(Math.max(event.engagement.scrollDepth, 0), 100) : undefined,
              interactionCount: typeof event.engagement.interactionCount === "number" ? Math.min(event.engagement.interactionCount, 10000) : undefined,
            }
          : undefined,
        genderPreference: ["male", "female", "unisex"].includes(event.genderPreference)
          ? event.genderPreference : undefined,
      }));

    if (validEvents.length === 0) {
      return NextResponse.json({ success: true, tracked: 0 });
    }

    // Store events
    await connectDB();
    const UserActivity = (await import("@/models/UserActivity")).default;
    await UserActivity.insertMany(validEvents, { ordered: false });

    return NextResponse.json({
      success: true,
      tracked: validEvents.length,
    });
  } catch (error) {
    logger.error("Error tracking activity", { error });
    // Don't return 500 for tracking — it should never block the user
    return NextResponse.json({ success: false, tracked: 0 });
  }
}
