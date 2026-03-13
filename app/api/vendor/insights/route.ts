import { NextRequest, NextResponse } from "next/server";
import { verifyAuth, rateLimitFallback } from "@/lib/middleware";
import { SmartRecommendationEngine } from "@/lib/smart-recommendation-engine";
import { serverLogger as logger } from "@/lib/logger";
import { recommendationCache, CacheKeys, CacheTTL } from "@/lib/recommendation-cache";

// ─── Vendor Insights API ────────────────────────────────────────────────────────
// Returns actionable insights for the vendor dashboard.
// Requires vendor authentication.
// ────────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    // SECURITY: Only vendors can access vendor insights
    if (user.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Vendor access required" },
        { status: 403 },
      );
    }

    // Rate limit per vendor
    if (!rateLimitFallback(`insights:${user.id}`)) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429 },
      );
    }

    // Vendor can only view their own insights
    const vendorId = user.id;

    const insights = await recommendationCache.getOrSet(
      CacheKeys.vendorInsights(vendorId),
      () => SmartRecommendationEngine.getVendorInsights(vendorId),
      CacheTTL.VENDOR_INSIGHTS
    );

    return NextResponse.json({
      success: true,
      data: insights,
    });
  } catch (error) {
    logger.error("Error getting vendor insights", { error });
    return NextResponse.json(
      { success: false, error: "Failed to load insights" },
      { status: 500 },
    );
  }
}
