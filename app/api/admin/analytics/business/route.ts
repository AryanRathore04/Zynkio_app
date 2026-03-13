import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";
import { BusinessAnalyticsService } from "@/lib/business-analytics-service";

export const dynamic = "force-dynamic";

/**
 * Business & Demand Analytics API
 *
 * Returns comprehensive analytics for admin dashboard including:
 * - Customer behavior (repeat rate, retention)
 * - Funnel analysis (book → pay → complete)
 * - Demand timing (peak hours/days)
 * - City-wise demand
 * - Search analytics
 * - Quality metrics (ratings, reviews)
 * - Vendor performance
 */
async function getBusinessAnalyticsHandler(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Date range filters (optional)
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");
    const metric = searchParams.get("metric"); // Specific metric or "all"

    const startDate = startDateParam ? new Date(startDateParam) : undefined;
    const endDate = endDateParam ? new Date(endDateParam) : undefined;

    // Validate dates
    if (startDate && isNaN(startDate.getTime())) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid startDate format",
        },
        { status: 400 },
      );
    }

    if (endDate && isNaN(endDate.getTime())) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid endDate format",
        },
        { status: 400 },
      );
    }

    logger.info("[BusinessAnalytics] Fetching analytics", {
      metric,
      startDate: startDate?.toISOString(),
      endDate: endDate?.toISOString(),
    });

    let response: any = {
      success: true,
      dateRange: {
        start: startDate?.toISOString() || null,
        end: endDate?.toISOString() || null,
      },
    };

    // Fetch specific metric or all
    switch (metric) {
      case "customer-behavior":
        response.customerBehavior =
          await BusinessAnalyticsService.getCustomerBehavior(
            startDate,
            endDate,
          );
        break;

      case "funnel":
        response.funnel = await BusinessAnalyticsService.getFunnelMetrics(
          startDate,
          endDate,
        );
        break;

      case "demand-timing":
        response.demandTiming = await BusinessAnalyticsService.getDemandTiming(
          startDate,
          endDate,
        );
        break;

      case "city-demand":
        const limit = parseInt(searchParams.get("limit") || "20");
        response.cityDemand = await BusinessAnalyticsService.getCityDemand(
          limit,
          startDate,
          endDate,
        );
        break;

      case "search":
        response.searchAnalytics =
          await BusinessAnalyticsService.getSearchAnalytics(startDate, endDate);
        break;

      case "quality":
        response.quality = await BusinessAnalyticsService.getQualityMetrics(
          startDate,
          endDate,
        );
        break;

      case "vendor-performance":
        response.vendorPerformance =
          await BusinessAnalyticsService.getVendorPerformance(
            startDate,
            endDate,
          );
        break;

      case "all":
      default:
        // Fetch all metrics in parallel
        const [
          customerBehavior,
          funnel,
          demandTiming,
          cityDemand,
          searchAnalytics,
          quality,
          vendorPerformance,
        ] = await Promise.all([
          BusinessAnalyticsService.getCustomerBehavior(startDate, endDate),
          BusinessAnalyticsService.getFunnelMetrics(startDate, endDate),
          BusinessAnalyticsService.getDemandTiming(startDate, endDate),
          BusinessAnalyticsService.getCityDemand(20, startDate, endDate),
          BusinessAnalyticsService.getSearchAnalytics(startDate, endDate),
          BusinessAnalyticsService.getQualityMetrics(startDate, endDate),
          BusinessAnalyticsService.getVendorPerformance(startDate, endDate),
        ]);

        response = {
          ...response,
          customerBehavior,
          funnel,
          demandTiming,
          cityDemand,
          searchAnalytics,
          quality,
          vendorPerformance,
        };
        break;
    }

    response.generatedAt = new Date().toISOString();

    logger.info("[BusinessAnalytics] Analytics generated successfully", {
      metric,
      hasCustomerBehavior: !!response.customerBehavior,
      hasFunnel: !!response.funnel,
      hasDemandTiming: !!response.demandTiming,
    });

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "private, no-cache, max-age=0",
      },
    });
  } catch (error: any) {
    logger.error("[BusinessAnalytics] Error generating analytics", {
      error: error.message,
      stack: error.stack,
    });

    return NextResponse.json(
      {
        success: false,
        error: "Failed to generate business analytics",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.VIEW_ALL_ANALYTICS,
  getBusinessAnalyticsHandler,
);
