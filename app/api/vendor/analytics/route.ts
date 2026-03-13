import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/auth";
import { getVendorAnalytics } from "@/lib/vendor-analytics-service";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function getVendorAnalyticsHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;

    // Verify user is a vendor
    if (!currentUser || currentUser.userType !== "vendor") {
      logger.warn("Non-vendor attempted to access vendor analytics", {
        userId: currentUser?.id,
        userType: currentUser?.userType,
      });
      return NextResponse.json(
        { error: "Only vendors can access this endpoint" },
        { status: 403 },
      );
    }

    const vendorId = currentUser.id;
    const { searchParams } = new URL(request.url);

    // Parse date range parameters
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");
    const rangeParam = searchParams.get("range"); // today, 7days, 30days, custom

    // If no date range specified, return simple overview analytics (for dashboard overview cards)
    if (!rangeParam && !startDateParam && !endDateParam) {
      logger.info("Fetching simple overview analytics", { vendorId });

      const now = new Date();
      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 365); // Last year for overview
      const endDate = new Date(now);

      const analytics = await getVendorAnalytics({
        vendorId,
        startDate,
        endDate,
      });

      // Return flat structure for overview section
      return NextResponse.json({
        totalBookings: analytics.overview.totalBookings,
        pendingBookings:
          analytics.overview.totalBookings -
          analytics.overview.completedBookings -
          analytics.overview.cancelledBookings -
          (analytics.overview.noShowBookings || 0),
        completedBookings: analytics.overview.completedBookings,
        totalRevenue: analytics.overview.totalRevenue,
        todayRevenue: analytics.overview.todayRevenue,
        pendingRevenue: analytics.overview.pendingRevenue,
        averageRating: analytics.overview.averageRating,
        totalReviews: analytics.overview.totalReviews,
      });
    }

    let startDate: Date;
    let endDate: Date;

    // Determine date range
    if (rangeParam) {
      const now = new Date();
      endDate = new Date(now);

      switch (rangeParam) {
        case "today":
          startDate = new Date(now);
          startDate.setHours(0, 0, 0, 0);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "7days":
          startDate = new Date(now);
          startDate.setDate(startDate.getDate() - 7);
          startDate.setHours(0, 0, 0, 0);
          break;
        case "30days":
          startDate = new Date(now);
          startDate.setDate(startDate.getDate() - 30);
          startDate.setHours(0, 0, 0, 0);
          break;
        case "custom":
          if (!startDateParam || !endDateParam) {
            return NextResponse.json(
              {
                error: "startDate and endDate are required for custom range",
              },
              { status: 400 },
            );
          }
          startDate = new Date(startDateParam);
          endDate = new Date(endDateParam);
          break;
        default:
          // Default to last 30 days
          startDate = new Date(now);
          startDate.setDate(startDate.getDate() - 30);
          startDate.setHours(0, 0, 0, 0);
      }
    } else if (startDateParam && endDateParam) {
      startDate = new Date(startDateParam);
      endDate = new Date(endDateParam);
    } else {
      // Default to last 30 days
      const now = new Date();
      endDate = new Date(now);
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 30);
      startDate.setHours(0, 0, 0, 0);
    }

    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid date format" },
        { status: 400 },
      );
    }

    if (startDate > endDate) {
      return NextResponse.json(
        { error: "startDate must be before endDate" },
        { status: 400 },
      );
    }

    logger.info("Fetching vendor analytics", {
      vendorId,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });

    // Fetch analytics
    const analytics = await getVendorAnalytics({
      vendorId,
      startDate,
      endDate,
    });

    // Log the fetched data for debugging
    logger.info("Analytics fetched successfully", {
      vendorId,
      totalBookings: analytics.overview.totalBookings,
      hasData: analytics.overview.totalBookings > 0,
    });

    return NextResponse.json({
      success: true,
      data: analytics,
      dateRange: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
    });
  } catch (error) {
    logger.error("Error in vendor analytics endpoint", { error });
    return NextResponse.json(
      {
        error: "Failed to fetch analytics",
        ...(process.env.NODE_ENV !== "production" && { details: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

export const GET = requireAuth(getVendorAnalyticsHandler);
