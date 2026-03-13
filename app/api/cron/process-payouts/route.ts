/**
 * Cron Job: Process Automatic Payouts
 *
 * Finds vendors with pending payouts that are eligible for automatic processing
 * and initiates Razorpay payouts for those with linked fund accounts.
 *
 * Schedule: Run daily (or per admin-configured frequency)
 * Authorization: Requires CRON_SECRET_KEY bearer token
 *
 * GET  /api/cron/process-payouts - Check status and pending payout counts
 * POST /api/cron/process-payouts - Process eligible automatic payouts
 */

import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Vendor from "@/models/Vendor";
import PayoutLog from "@/models/PayoutLog";
import { RazorpayPayoutService } from "@/lib/razorpay-payout-service";
import { CommissionPayoutService } from "@/lib/commission-payout-service";
import { serverLogger as logger } from "@/lib/logger";

const DEFAULT_COMMISSION_RATE = 20; // Percentage (e.g. 20 means 20%), matches CommissionConfig schema

// Verify cron authorization
function verifyCronAuth(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  const cronKey = authHeader?.replace("Bearer ", "");
  return cronKey === process.env.CRON_SECRET_KEY;
}

// GET - Check pending payout status
export async function GET(request: NextRequest) {
  try {
    if (!verifyCronAuth(request)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    // Get booking IDs that already have payouts
    const processedPayouts = await PayoutLog.find({})
      .select("bookingId")
      .lean();
    const processedBookingIds = processedPayouts.map((p: any) => p.bookingId);

    // Count pending bookings needing payout
    const pendingCount = await Booking.countDocuments({
      status: "completed",
      paymentStatus: "paid",
      _id: { $nin: processedBookingIds },
    });

    return NextResponse.json({
      success: true,
      status: "ready",
      pendingPayouts: pendingCount,
      razorpayConfigured: RazorpayPayoutService.isConfigured(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("Payout cron status check failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { success: false, error: "Status check failed" },
      { status: 500 },
    );
  }
}

// POST - Process eligible payouts
export async function POST(request: NextRequest) {
  try {
    if (!verifyCronAuth(request)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    logger.info("Starting automatic payout processing");

    // Get already-processed booking IDs
    const processedPayouts = await PayoutLog.find({})
      .select("bookingId")
      .lean();
    const processedBookingIds = processedPayouts.map((p: any) => p.bookingId);

    // Find all pending bookings needing payout
    const pendingBookings = await Booking.find({
      status: "completed",
      paymentStatus: "paid",
      _id: { $nin: processedBookingIds },
    })
      .sort({ createdAt: 1 }) // Oldest first
      .limit(50) // Process in batches of 50
      .lean();

    if (pendingBookings.length === 0) {
      logger.info("No pending payouts to process");
      return NextResponse.json({
        success: true,
        message: "No pending payouts",
        processed: 0,
        skipped: 0,
        failed: 0,
      });
    }

    let processed = 0;
    let skipped = 0;
    let failed = 0;
    const errors: Array<{ bookingId: string; error: string }> = [];

    // Pre-fetch all unique vendors in one query to avoid N+1
    const uniqueVendorIds = [
      ...new Set(
        pendingBookings
          .map((b: any) => b.vendorId?.toString())
          .filter(Boolean),
      ),
    ];
    const vendors = await Vendor.find({ _id: { $in: uniqueVendorIds } })
      .select("businessName email payoutSettings")
      .lean();
    const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));

    // Pre-fetch commission configs in batch
    const commissionConfigs = await Promise.all(
      uniqueVendorIds.map((id) =>
        CommissionPayoutService.getActiveCommissionConfig(id).then((cfg) => [id, cfg] as const),
      ),
    );
    const configMap = new Map(commissionConfigs);

    for (const booking of pendingBookings) {
      try {
        const vendorId = (booking as any).vendorId?.toString();
        if (!vendorId) {
          skipped++;
          continue;
        }

        // Use pre-fetched vendor data
        const vendor = vendorMap.get(vendorId);

        if (!vendor) {
          skipped++;
          continue;
        }

        // Check if vendor can use automatic payouts
        const canAutoPaypout =
          (vendor as any).payoutSettings?.isVerified &&
          (vendor as any).payoutSettings?.autoPayoutEnabled &&
          (vendor as any).payoutSettings?.razorpayFundAccountId &&
          RazorpayPayoutService.isConfigured();

        if (!canAutoPaypout) {
          // Skip vendors without auto-payout setup (admin will process manually)
          skipped++;
          continue;
        }

        // Calculate commission using per-vendor config
        const amount = (booking as any).totalPrice || 0;
        if (amount <= 0) {
          skipped++;
          continue;
        }

        // Use pre-fetched commission config
        const commissionConfig = configMap.get(vendorId);
        const commissionRate =
          commissionConfig?.commissionRate ?? DEFAULT_COMMISSION_RATE;
        const platformCommission =
          commissionConfig?.commissionType === "flat_fee"
            ? Math.round(commissionRate)
            : Math.round((amount * commissionRate) / 100);
        const vendorPayout = amount - platformCommission;

        // Process Razorpay payout
        const payoutResult = await RazorpayPayoutService.createPayout({
          account_number: process.env.RAZORPAYX_ACCOUNT_NUMBER || "",
          fund_account_id: (vendor as any).payoutSettings.razorpayFundAccountId,
          amount: Math.round(vendorPayout * 100), // Razorpay expects paise
          currency: "INR",
          mode: (vendor as any).payoutSettings?.preferredPayoutMode || "IMPS",
          purpose: "payout",
          reference_id: `booking_${(booking as any)._id.toString()}`,
          narration: `Zynkio payout for booking ${(booking as any)._id
            .toString()
            .slice(-8)}`,
        });

        // Log to PayoutLog
        await PayoutLog.create({
          bookingId: (booking as any)._id.toString(),
          vendorId,
          amount,
          vendorPayout,
          platformCommission,
          method: (vendor as any).payoutSettings?.preferredPayoutMode || "IMPS",
          payoutType: "razorpay_auto",
          reference: payoutResult.id || "",
          adminNotes: "Auto-processed by cron job",
          processedBy: "system",
          processedAt: new Date(),
          razorpayPayoutId: payoutResult.id,
          razorpayStatus: payoutResult.status || "processing",
        });

        processed++;

        logger.info("Auto payout processed", {
          bookingId: (booking as any)._id.toString(),
          vendorId,
          vendorPayout,
          razorpayPayoutId: payoutResult.id,
        });
      } catch (error) {
        failed++;
        const bookingId = (booking as any)._id?.toString() || "unknown";
        const errorMsg = error instanceof Error ? error.message : String(error);
        errors.push({ bookingId, error: errorMsg });

        logger.error("Failed to process auto payout for booking", {
          bookingId,
          error: errorMsg,
        });
      }
    }

    logger.info("Automatic payout processing completed", {
      total: pendingBookings.length,
      processed,
      skipped,
      failed,
    });

    return NextResponse.json({
      success: true,
      message: "Payout processing completed",
      total: pendingBookings.length,
      processed,
      skipped,
      failed,
      errors: errors.length > 0 ? errors : undefined,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("Automatic payout processing failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        success: false,
        error: "Payout processing failed",
        ...(process.env.NODE_ENV !== "production" && { message: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}
