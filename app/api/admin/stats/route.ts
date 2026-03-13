import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/stats - Get real-time statistics for reports section
 *
 * FIX: Revenue now only counts completed+paid bookings (previously counted ALL
 * bookings including cancelled/unpaid, inflating numbers).
 * FIX: Now uses requirePermission middleware for consistent RBAC instead of
 * manual token validation.
 * FIX: Uses aggregation instead of loading all bookings into memory.
 */
async function handler(request: NextRequest) {
  try {
    await connectDB();

    // Dynamic imports to ensure models are properly registered in production
    const Booking = (await import("@/models/Booking")).default;
    const Admin = (await import("@/models/Admin")).default;
    const Vendor = (await import("@/models/Vendor")).default;
    const Customer = (await import("@/models/Customer")).default;

    // Run all queries in parallel for performance
    const [
      totalBookings,
      revenueResult,
      activeVendors,
      totalAdmins,
      totalVendorCount,
      totalCustomers,
    ] = await Promise.all([
      Booking.countDocuments({}),
      // Only count revenue from COMPLETED + PAID bookings (the correct metric)
      Booking.aggregate([
        {
          $match: {
            status: "completed",
            paymentStatus: "paid",
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$totalPrice" },
          },
        },
      ]),
      Vendor.countDocuments({ status: "approved" }),
      Admin.countDocuments({ status: { $ne: "suspended" } }),
      Vendor.countDocuments({ status: { $ne: "suspended" } }),
      Customer.countDocuments({ status: { $ne: "suspended" } }),
    ]);

    const totalRevenue = revenueResult[0]?.totalRevenue || 0;
    const totalUsers = totalAdmins + totalVendorCount + totalCustomers;

    logger.info("Admin stats fetched", {
      totalBookings,
      totalRevenue,
      activeVendors,
      totalUsers,
    });

    return NextResponse.json({
      success: true,
      stats: {
        totalBookings,
        totalRevenue,
        activeVendors,
        totalUsers,
      },
    });
  } catch (error: any) {
    logger.error("Error fetching admin stats", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch statistics",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.VIEW_ALL_ANALYTICS,
  handler,
);
