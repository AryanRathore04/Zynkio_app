/**
 * Admin Payout History API
 * Fetches completed payouts from PayoutLog with vendor details
 */

import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import PayoutLog from "@/models/PayoutLog";
import Vendor from "@/models/Vendor";
import Booking from "@/models/Booking";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function getPayoutHistoryHandler(req: NextRequest) {
  try {
    await connectDB();

    const searchParams = req.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const vendorId = searchParams.get("vendorId");

    // Build query
    const query: any = {};
    if (vendorId) {
      query.vendorId = vendorId;
    }

    const totalCount = await PayoutLog.countDocuments(query);
    const skip = (page - 1) * limit;

    const payoutLogs = await PayoutLog.find(query)
      .sort({ processedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Batch fetch vendors and bookings instead of N+1 queries
    const vendorIds = [...new Set(payoutLogs.map((p: any) => p.vendorId))];
    const bookingIds = [...new Set(payoutLogs.map((p: any) => p.bookingId))];

    const [vendors, bookings] = await Promise.all([
      Vendor.find({ _id: { $in: vendorIds } })
        .select("businessName email phone")
        .lean(),
      Booking.find({ _id: { $in: bookingIds } })
        .select("datetime serviceId")
        .lean(),
    ]);

    const vendorMap = new Map(
      vendors.map((v: any) => [v._id.toString(), v]),
    );
    const bookingMap = new Map(
      bookings.map((b: any) => [b._id.toString(), b]),
    );

    // Enrich payout logs with vendor/booking data
    const enrichedPayouts = payoutLogs.map((log: any) => {
      const vendor = vendorMap.get(log.vendorId);
      const booking = bookingMap.get(log.bookingId);

      return {
        _id: log._id.toString(),
        bookingId: log.bookingId,
        vendorId: log.vendorId,
        amount: log.amount,
        vendorPayout: log.vendorPayout,
        platformCommission: log.platformCommission,
        method: log.method,
        payoutType: log.payoutType || "manual",
        reference: log.reference,
        adminNotes: log.adminNotes,
        processedBy: log.processedBy,
        processedAt: log.processedAt,
        razorpayPayoutId: log.razorpayPayoutId,
        razorpayStatus: log.razorpayStatus,
        razorpayUtr: log.razorpayUtr,
        razorpayFailureReason: log.razorpayFailureReason,
        vendor: vendor
          ? {
              businessName: (vendor as any).businessName,
              email: (vendor as any).email,
              phone: (vendor as any).phone,
            }
          : null,
        booking: booking
          ? {
              datetime: (booking as any).datetime,
            }
          : null,
      };
    });

    // Calculate summary across ALL payouts (not just current page)
    const summaryAgg = await PayoutLog.aggregate([
      ...(vendorId ? [{ $match: { vendorId } }] : []),
      {
        $group: {
          _id: null,
          totalPayouts: { $sum: 1 },
          totalAmount: { $sum: "$amount" },
          totalVendorPayout: { $sum: "$vendorPayout" },
          totalPlatformCommission: { $sum: "$platformCommission" },
        },
      },
    ]);

    const summary = summaryAgg[0] || {
      totalPayouts: 0,
      totalAmount: 0,
      totalVendorPayout: 0,
      totalPlatformCommission: 0,
    };

    return NextResponse.json({
      success: true,
      payouts: enrichedPayouts,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
        totalItems: totalCount,
      },
      summary: {
        totalPayouts: summary.totalPayouts,
        totalAmount: summary.totalAmount,
        totalVendorPayout: summary.totalVendorPayout,
        totalPlatformCommission: summary.totalPlatformCommission,
      },
    });
  } catch (error) {
    logger.error("Failed to fetch payout history", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch payout history",
        ...(process.env.NODE_ENV !== "production" && { error: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.PROCESS_PAYOUTS,
  getPayoutHistoryHandler,
);
