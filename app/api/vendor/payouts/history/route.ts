/**
 * Vendor Payout History API
 * GET /api/vendor/payouts/history - Returns the authenticated vendor's payout history and earnings summary
 */

import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import PayoutLog from "@/models/PayoutLog";
import Booking from "@/models/Booking";
import { getVendorCommissionRate } from "@/lib/vendor-analytics-service";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function getVendorPayoutHistoryHandler(req: NextRequest) {
  try {
    await connectDB();

    const currentUser = (req as any).user;
    const vendorId = currentUser.id;

    const searchParams = req.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    // Get vendor's payout history
    const totalCount = await PayoutLog.countDocuments({ vendorId });
    const payouts = await PayoutLog.find({ vendorId })
      .sort({ processedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Batch fetch booking details
    const bookingIds = payouts.map((p: any) => p.bookingId);
    const bookings = await Booking.find({ _id: { $in: bookingIds } })
      .select("datetime serviceId")
      .populate("serviceId", "name price")
      .lean();

    const bookingMap = new Map(bookings.map((b: any) => [b._id.toString(), b]));

    // Enrich payouts with booking data
    const enrichedPayouts = payouts.map((payout: any) => {
      const booking = bookingMap.get(payout.bookingId);
      return {
        _id: payout._id.toString(),
        bookingId: payout.bookingId,
        amount: payout.amount,
        vendorPayout: payout.vendorPayout,
        platformCommission: payout.platformCommission,
        method: payout.method,
        payoutType: payout.payoutType,
        reference: payout.reference,
        processedAt: payout.processedAt,
        razorpayStatus: payout.razorpayStatus,
        razorpayUtr: payout.razorpayUtr,
        booking: booking
          ? {
              datetime: (booking as any).datetime,
              serviceName: (booking as any).serviceId?.name || "Service",
              servicePrice: (booking as any).serviceId?.price || 0,
            }
          : null,
      };
    });

    // Calculate earnings summary (across ALL payouts)
    const summaryAgg = await PayoutLog.aggregate([
      { $match: { vendorId } },
      {
        $group: {
          _id: null,
          totalPayouts: { $sum: 1 },
          totalEarnings: { $sum: "$vendorPayout" },
          totalBookingAmount: { $sum: "$amount" },
          totalCommission: { $sum: "$platformCommission" },
        },
      },
    ]);

    const summary = summaryAgg[0] || {
      totalPayouts: 0,
      totalEarnings: 0,
      totalBookingAmount: 0,
      totalCommission: 0,
    };

    // Count pending payouts (bookings paid but not yet processed)
    const processedBookingIds = await PayoutLog.find({ vendorId })
      .select("bookingId")
      .lean();
    const processedIds = processedBookingIds.map((p: any) => p.bookingId);

    const pendingCount = await Booking.countDocuments({
      vendorId,
      status: "completed",
      paymentStatus: "paid",
      _id: { $nin: processedIds },
    });

    const pendingBookings = await Booking.find({
      vendorId,
      status: "completed",
      paymentStatus: "paid",
      _id: { $nin: processedIds },
    })
      .select("totalPrice")
      .lean();

    const pendingAmountGross = pendingBookings.reduce(
      (sum: number, b: any) => sum + (b.totalPrice || 0),
      0,
    );

    // Use dynamic per-vendor commission rate (consistent with analytics service)
    // Deduct commission + 18% GST on commission (total deduction = rate * 1.18)
    const commissionRate = await getVendorCommissionRate(vendorId);
    const pendingCommission = Math.round(
      (pendingAmountGross * commissionRate) / 100,
    );
    const pendingCommissionGst = Math.round(pendingCommission * 0.18);
    const pendingAmount = pendingAmountGross - pendingCommission - pendingCommissionGst;

    return NextResponse.json({
      success: true,
      payouts: enrichedPayouts,
      summary: {
        totalPayouts: summary.totalPayouts,
        totalEarnings: summary.totalEarnings,
        totalBookingAmount: summary.totalBookingAmount,
        totalCommission: summary.totalCommission,
        pendingPayouts: pendingCount,
        pendingAmount,
      },
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
        totalItems: totalCount,
      },
    });
  } catch (error) {
    logger.error("Failed to fetch vendor payout history", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { success: false, error: "Failed to fetch payout history" },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.VIEW_OWN_ANALYTICS,
  getVendorPayoutHistoryHandler,
);
