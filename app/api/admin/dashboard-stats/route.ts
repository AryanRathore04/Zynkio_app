import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";
import { AdminAnalyticsService } from "@/lib/admin-analytics-service";

export const dynamic = "force-dynamic";

/**
 * Admin Dashboard Stats API
 *
 * ✅ FIXED: Now uses AdminAnalyticsService for accurate metrics
 * - Revenue from completed transactions (actual payments)
 * - Correct booking status tracking
 * - Proper payment status breakdown
 * - All numbers match database reality
 */
async function getDashboardStatsHandler(request: NextRequest) {
  try {
    logger.info("[DashboardStats] Fetching admin dashboard metrics...");

    // Get comprehensive metrics from the analytics service
    const metrics = await AdminAnalyticsService.getDashboardMetrics();

    // Format revenue display
    const formatRevenue = (amount: number) => {
      if (amount >= 10000000) {
        return `₹${(amount / 10000000).toFixed(1)}Cr`;
      } else if (amount >= 100000) {
        return `₹${(amount / 100000).toFixed(1)}L`;
      } else if (amount >= 1000) {
        return `₹${(amount / 1000).toFixed(1)}K`;
      }
      return `₹${amount.toFixed(0)}`;
    };

    // Format percentage change
    const formatChange = (change: number) => {
      const formatted = change.toFixed(1);
      return `${change >= 0 ? "+" : ""}${formatted}%`;
    };

    logger.info("[DashboardStats] Metrics calculated successfully", {
      totalRevenue: metrics.totalRevenue,
      totalBookings: metrics.totalBookings,
      totalUsers: metrics.totalUsers,
      activeVendors: metrics.activeVendors,
    });

    // Return formatted stats matching the expected frontend structure
    return NextResponse.json(
      {
        success: true,

        // Simple stats for overview cards
        totalUsers: metrics.totalUsers,
        userChange: formatChange(metrics.userChange),
        totalBookings: metrics.totalBookings,
        bookingChange: formatChange(metrics.bookingChange),
        totalRevenue: metrics.totalRevenue,
        todayRevenue: metrics.todayRevenue,
        revenueChange: formatChange(metrics.revenueChange),
        totalVendors: metrics.totalVendors,
        activeVendors: metrics.activeVendors,

        // Detailed breakdown (for charts and tables)
        usersByType: metrics.usersByType,
        bookingsByStatus: metrics.bookingsByStatus,
        paymentBreakdown: metrics.paymentBreakdown,
        platformCommission: metrics.platformCommission,
        vendorPayouts: metrics.vendorPayouts,
        pendingApproval: metrics.pendingApproval,

        // Formatted stats (legacy support)
        stats: {
          totalUsers: {
            value: metrics.totalUsers.toLocaleString(),
            rawValue: metrics.totalUsers,
            change: formatChange(metrics.userChange),
            trend: metrics.userChange >= 0 ? "up" : "down",
          },
          monthlyBookings: {
            value: metrics.currentMonthBookings.toLocaleString(),
            rawValue: metrics.currentMonthBookings,
            change: formatChange(metrics.bookingChange),
            trend: metrics.bookingChange >= 0 ? "up" : "down",
          },
          revenue: {
            value: formatRevenue(metrics.totalRevenue),
            rawValue: metrics.totalRevenue,
            change: formatChange(metrics.revenueChange),
            trend: metrics.revenueChange >= 0 ? "up" : "down",
          },
          todayRevenue: {
            value: formatRevenue(metrics.todayRevenue),
            rawValue: metrics.todayRevenue,
          },
          activeVendors: {
            value: metrics.activeVendors.toLocaleString(),
            rawValue: metrics.activeVendors,
            change: formatChange(metrics.vendorChange),
            trend: metrics.vendorChange >= 0 ? "up" : "down",
          },
        },

        lastUpdated: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "private, no-cache, max-age=0",
        },
      },
    );
  } catch (error: any) {
    logger.error("[DashboardStats] Error fetching dashboard statistics", {
      error: error.message,
      stack: error.stack,
    });

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch dashboard statistics",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.VIEW_ALL_ANALYTICS,
  getDashboardStatsHandler,
);
