import { NextRequest, NextResponse } from "next/server";
import { AdminAnalyticsService } from "@/lib/admin-analytics-service";
import { serverLogger as logger } from "@/lib/logger";
import { verifyAccessToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Popular Areas Analytics API
 *
 * ✅ FIXED: Now uses Transaction model for ACTUAL revenue
 * - Revenue from completed transactions only
 * - No longer counts unpaid/pending bookings
 * - Groups by vendor city from transaction data
 */
export async function GET(request: NextRequest) {
  try {
    // Verify admin authentication
    const authHeader = request.headers.get("Authorization");
    if (!authHeader) {
      logger.warn("Popular areas API called without Authorization header");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const decoded = verifyAccessToken(token);

    if (!decoded) {
      logger.warn("Popular areas API called with invalid/expired token");
      return NextResponse.json(
        { error: "Unauthorized - Invalid or expired token" },
        { status: 401 },
      );
    }

    if (decoded.userType !== "admin") {
      logger.warn("Popular areas API called by non-admin user", {
        userId: decoded.id,
        userType: decoded.userType,
      });
      return NextResponse.json(
        { error: "Forbidden - Admin access required" },
        { status: 403 },
      );
    }

    logger.info("[PopularAreas] Fetching popular cities by revenue", {
      adminId: decoded.id,
    });

    // Get popular cities from analytics service (uses Transaction model)
    const cities = await AdminAnalyticsService.getPopularCities(20);

    logger.info("[PopularAreas] Popular cities fetched successfully", {
      adminId: decoded.id,
      cityCount: cities.length,
      topCity: cities[0]?.city,
      topRevenue: cities[0]?.revenue,
    });

    return NextResponse.json({
      success: true,
      data: {
        cities: cities.map((city) => ({
          city: city.city,
          state: city.state,
          bookingCount: city.bookingCount,
          revenue: city.revenue,
          vendorCount: city.vendorCount,
          averageRating: parseFloat(city.averageRating.toFixed(1)),
        })),
        total: cities.length,
      },
    });
  } catch (error) {
    logger.error("Error getting popular areas", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to get popular areas",
        ...(process.env.NODE_ENV !== "production" && { message: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}
