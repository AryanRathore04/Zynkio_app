/**
 * Admin Live Updates - Polling Endpoint
 *
 * Primary endpoint for stable 30-second polling updates.
 * Returns events and live stats since the last poll.
 *
 * ✅ UPDATED: Now the main real-time data source (SSE deprecated)
 *
 * Endpoint: GET /api/admin/live-updates?since=<timestamp>
 *
 * Usage:
 *   const response = await fetch(`/api/admin/live-updates?since=${lastPollTime}`);
 */

import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { adminEvents } from "@/lib/events/admin-events";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import type { LiveStatsSnapshot } from "@/types/admin-events";

export const dynamic = "force-dynamic";
export const maxDuration = 10; // Vercel max duration limit

/**
 * Get live updates since last poll
 */
async function getLiveUpdatesHandler(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const since = searchParams.get("since");

    // Get events since last poll (if provided)
    const events = since
      ? adminEvents.getEventsSince(since)
      : adminEvents.getRecentEvents(20);

    // Get current live stats snapshot
    const liveStats = await getLiveStatsSnapshot();

    logger.info("[AdminLiveUpdates] Polling request processed", {
      since,
      eventsReturned: events.length,
    });

    return NextResponse.json(
      {
        success: true,
        timestamp: new Date().toISOString(),
        events,
        liveStats,
        hasMore: events.length > 0,
      },
      {
        headers: {
          "Cache-Control":
            "private, no-cache, no-store, must-revalidate, max-age=0",
          Pragma: "no-cache",
          Expires: "0",
        },
      },
    );
  } catch (error: any) {
    logger.error("[AdminLiveUpdates] Error processing polling request", {
      error: error.message,
      stack: error.stack,
    });

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch live updates",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

/**
 * Calculate live stats snapshot for polling response
 */
async function getLiveStatsSnapshot(): Promise<LiveStatsSnapshot> {
  try {
    await connectDB();

    const Booking = (await import("@/models/Booking")).default;
    const Vendor = (await import("@/models/Vendor")).default;
    const { Transaction } = await import("@/models/Transaction");

    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 7);

    // ============================================================
    // PARALLEL QUERIES FOR SPEED
    // ============================================================

    const [
      liveBookingsNow,
      bookingsToday,
      bookingsThisWeek,
      revenueToday,
      revenueYesterday,
      pendingVendorApprovals,
      failedPayouts,
      manualPayoutsRequired,
      recentBookings,
      activeVendorsOnline,
    ] = await Promise.all([
      // Live bookings happening RIGHT NOW
      Booking.countDocuments({
        status: "confirmed",
        datetime: {
          $gte: now,
          $lte: new Date(now.getTime() + 4 * 60 * 60 * 1000), // Next 4 hours
        },
      }),

      // Bookings today
      Booking.countDocuments({
        createdAt: { $gte: todayStart },
      }),

      // Bookings this week
      Booking.countDocuments({
        createdAt: { $gte: weekStart },
      }),

      // Revenue today (from completed transactions)
      Transaction.aggregate([
        {
          $match: {
            type: "booking_payment",
            status: "completed",
            createdAt: { $gte: todayStart },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]).then((result) => result[0]?.total || 0),

      // Revenue yesterday
      Transaction.aggregate([
        {
          $match: {
            type: "booking_payment",
            status: "completed",
            createdAt: { $gte: yesterdayStart, $lt: todayStart },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]).then((result) => result[0]?.total || 0),

      // Pending vendor approvals
      Vendor.countDocuments({ status: "pending" }),

      // Failed payouts
      Transaction.countDocuments({
        type: "vendor_payout",
        status: "failed",
      }),

      // Manual payouts required
      Transaction.countDocuments({
        requiresManualPayout: true,
        manualPayoutCompletedAt: { $exists: false },
      }),

      // Recent bookings (last 10)
      Booking.find({})
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("customerId", "firstName lastName")
        .populate("vendorId", "businessName firstName lastName")
        .populate("serviceId", "name")
        .lean()
        .then((bookings) =>
          bookings.map((b: any) => ({
            bookingId: b._id.toString(),
            customerId: b.customerId?._id?.toString(),
            customerName: b.customerId
              ? `${b.customerId.firstName} ${b.customerId.lastName}`
              : "Unknown",
            vendorId: b.vendorId?._id?.toString(),
            vendorName:
              b.vendorId?.businessName ||
              (b.vendorId
                ? `${b.vendorId.firstName} ${b.vendorId.lastName}`
                : "Unknown"),
            serviceId: b.serviceId?._id?.toString(),
            serviceName: b.serviceId?.name || "Unknown",
            amount: b.totalPrice,
            status: b.status,
            datetime: b.datetime?.toISOString(),
            paymentStatus: b.paymentStatus,
          })),
        ),

      // Active vendors online (heartbeat within last 2 minutes)
      Vendor.countDocuments({
        status: "approved",
        lastHeartbeat: { $gte: new Date(Date.now() - 2 * 60 * 1000) },
        isOnline: true,
      }),
    ]);

    // Calculate trends
    const bookingTrend =
      bookingsToday > bookingsThisWeek / 7
        ? "up"
        : bookingsToday < bookingsThisWeek / 7
          ? "down"
          : "stable";
    const revenueTrend =
      revenueToday > revenueYesterday
        ? "up"
        : revenueToday < revenueYesterday
          ? "down"
          : "stable";

    return {
      timestamp: new Date().toISOString(),
      liveBookingsNow,
      bookingsToday,
      bookingsThisWeek,
      revenueToday,
      revenueYesterday,
      pendingVendorApprovals,
      failedPayouts,
      manualPayoutsRequired,
      activeVendorsOnline,
      recentBookings,
      recentPayouts: [], // TODO: Add when we fetch recent payouts
      bookingTrend,
      revenueTrend,
    };
  } catch (error) {
    logger.error("[AdminLiveUpdates] Error calculating live stats", {
      error: error instanceof Error ? error.message : String(error),
    });

    // Return empty snapshot on error
    return {
      timestamp: new Date().toISOString(),
      liveBookingsNow: 0,
      bookingsToday: 0,
      bookingsThisWeek: 0,
      revenueToday: 0,
      revenueYesterday: 0,
      pendingVendorApprovals: 0,
      failedPayouts: 0,
      manualPayoutsRequired: 0,
      activeVendorsOnline: 0,
      recentBookings: [],
      recentPayouts: [],
      bookingTrend: "stable",
      revenueTrend: "stable",
    };
  }
}

export const GET = requirePermission(
  PERMISSIONS.VIEW_ALL_ANALYTICS,
  getLiveUpdatesHandler,
);
