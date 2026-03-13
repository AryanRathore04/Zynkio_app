import { NextRequest, NextResponse } from "next/server";
import { verifyAuth, rateLimitFallback } from "@/lib/middleware";
import { SmartRecommendationEngine } from "@/lib/smart-recommendation-engine";
import { serverLogger as logger } from "@/lib/logger";
import { recommendationCache, CacheKeys, CacheTTL } from "@/lib/recommendation-cache";
import mongoose from "mongoose";

// ─── Vendor Trust Signals API ───────────────────────────────────────────────────
// Returns real-time trust & urgency data for a vendor.
// All data is real — no fake urgency.
// Rate-limited per IP. Sensitive metrics (bookingsToday, repeatCustomerRate)
// only exposed to the vendor themselves.
// ────────────────────────────────────────────────────────────────────────────────

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vendorId: string }> },
) {
  try {
    const { vendorId } = await params;

    // Validate ObjectId format
    if (!vendorId || !mongoose.Types.ObjectId.isValid(vendorId)) {
      return NextResponse.json(
        { success: false, error: "Invalid vendor ID" },
        { status: 400 },
      );
    }

    // Rate limit by IP
    const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
    if (!rateLimitFallback(`trust:${ip}`)) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429 },
      );
    }

    const signals = await recommendationCache.getOrSet(
      CacheKeys.trustSignals(vendorId),
      () => SmartRecommendationEngine.getVendorTrustSignals(vendorId),
      CacheTTL.TRUST_SIGNALS
    );

    // Check if authenticated user is the vendor — only they get full data
    let isOwner = false;
    try {
      const user = await verifyAuth(request);
      if (user && user.id === vendorId) isOwner = true;
    } catch {
      // Not authenticated — that's fine, just return public data
    }

    // Only expose non-sensitive signals to public callers
    const publicData = {
      avgRating: signals.avgRating,
      totalReviews: signals.totalReviews,
      isHighDemand: signals.isHighDemand,
      responseTimeMinutes: signals.responseTimeMinutes,
    };

    return NextResponse.json({
      success: true,
      data: isOwner ? signals : publicData,
    });
  } catch (error) {
    logger.error("Error getting trust signals", { error });
    return NextResponse.json(
      { success: false, error: "Failed to load trust signals" },
      { status: 500 },
    );
  }
}
