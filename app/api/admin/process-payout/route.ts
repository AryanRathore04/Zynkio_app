/**
 * Admin Process Payout API - Hybrid Approach
 * Supports both manual and automatic Razorpay payouts
 */

import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import Transaction from "@/models/Transaction";
import Vendor from "@/models/Vendor";
import Booking from "@/models/Booking";
import PayoutLog from "@/models/PayoutLog";
import { serverLogger as logger } from "@/lib/logger";
import { RazorpayPayoutService } from "@/lib/razorpay-payout-service";
import { CommissionPayoutService } from "@/lib/commission-payout-service";

export const dynamic = "force-dynamic";

const DEFAULT_COMMISSION_RATE = 20; // Percentage (e.g. 20 means 20%), matches CommissionConfig schema

async function processPayoutHandler(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const {
      transactionId,
      manualPayoutMethod,
      manualPayoutReference,
      adminNotes,
      payoutMode, // "auto" or "manual"
    } = body;

    console.warn("[PROCESS-PAYOUT] Request body:", { transactionId, payoutMode });

    // Validate required fields
    if (!transactionId) {
      return NextResponse.json(
        { success: false, message: "Transaction ID is required" },
        { status: 400 },
      );
    }

    // First try to find as a transaction
    let transaction = await Transaction.findOne({
      transactionId,
      requiresManualPayout: true,
    });

    console.warn("[PROCESS-PAYOUT] Transaction found:", !!transaction);

    // If no transaction found, it might be a booking ID (fallback mode)
    if (!transaction) {
      console.warn("[PROCESS-PAYOUT] No transaction found, checking if it's a booking ID...");

      // Check if this is actually a booking
      const booking = await Booking.findById(transactionId);

      if (!booking) {
        return NextResponse.json(
          {
            success: false,
            message: "Transaction not found or does not require manual payout",
          },
          { status: 404 },
        );
      }

      console.warn("[PROCESS-PAYOUT] Booking found, processing as booking-based payout");

      // Handle booking-based payout with hybrid approach
      return await processBookingPayout(
        booking,
        payoutMode || "manual", // Default to manual if not specified
        manualPayoutMethod,
        manualPayoutReference,
        adminNotes,
        req,
      );
    }

    // Check if already processed (for transaction-based)
    if (
      transaction.transferStatus === "completed" &&
      transaction.manualPayoutProcessedAt
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Payout has already been processed",
        },
        { status: 400 },
      );
    }

    // Update transaction
    transaction.transferStatus = "completed";
    transaction.manualPayoutMethod = manualPayoutMethod;
    transaction.manualPayoutReference = manualPayoutReference;
    transaction.manualPayoutProcessedAt = new Date();
    transaction.manualPayoutProcessedBy = (req as any).user?.id; // From middleware
    transaction.adminNotes = adminNotes;
    transaction.requiresManualPayout = false; // No longer requires manual intervention

    await transaction.save();

    // Get vendor details for notification
    const vendor = await Vendor.findById(transaction.vendorId).select(
      "email businessName",
    );

    logger.info("Manual payout processed", {
      transactionId,
      vendorId: transaction.vendorId,
      amount: transaction.vendorPayout || transaction.vendorAmount,
      method: manualPayoutMethod,
      processedBy: (req as any).user?.id,
    });

    return NextResponse.json({
      success: true,
      message: "Payout processed successfully",
      transaction: {
        transactionId: transaction.transactionId,
        vendorId: transaction.vendorId,
        vendorName: vendor?.businessName || vendor?.email,
        amount: transaction.amount,
        vendorPayout: transaction.vendorPayout || transaction.vendorAmount,
        platformCommission: transaction.platformCommission,
        transferStatus: transaction.transferStatus,
        manualPayoutMethod: transaction.manualPayoutMethod,
        manualPayoutReference: transaction.manualPayoutReference,
        manualPayoutProcessedAt: transaction.manualPayoutProcessedAt,
        adminNotes: transaction.adminNotes,
      },
    });
  } catch (error) {
    logger.error("Failed to process manual payout", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process payout",
        ...(process.env.NODE_ENV !== "production" && { error: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

// Handle booking-based payout with hybrid approach (manual or automatic)
async function processBookingPayout(
  booking: any,
  payoutMode: "auto" | "manual",
  manualPayoutMethod: string,
  manualPayoutReference: string,
  adminNotes: string,
  req: NextRequest,
) {
  // SECURITY: Atomic lock to prevent double payout race condition.
  // Instead of read-then-check (which allows two concurrent requests to both pass),
  // we use findOneAndUpdate with upsert to atomically claim the payout slot.
  // Only the first request succeeds; the second gets a duplicate key error.
  const lockResult = await PayoutLog.findOneAndUpdate(
    { bookingId: booking._id.toString() },
    {
      $setOnInsert: {
        bookingId: booking._id.toString(),
        vendorId: booking.vendorId,
        status: "processing",
        processedBy: (req as any).user?.id || "admin",
        processedAt: new Date(),
      },
    },
    { upsert: true, new: false, rawResult: true },
  );

  // If the document already existed (not freshly inserted), it's a duplicate
  if (lockResult.lastErrorObject && !lockResult.lastErrorObject.upserted) {
    return NextResponse.json(
      {
        success: false,
        message: "Payout has already been processed or is in progress for this booking",
      },
      { status: 409 },
    );
  }

  const amount = booking.totalPrice || 0;

  // Look up per-vendor commission config, fall back to default 20%
  const commissionConfig =
    await CommissionPayoutService.getActiveCommissionConfig(
      booking.vendorId.toString(),
    );
  const commissionRate =
    commissionConfig?.commissionRate ?? DEFAULT_COMMISSION_RATE;
  const platformCommission =
    commissionConfig?.commissionType === "flat_fee"
      ? Math.round(commissionRate)
      : Math.round((amount * commissionRate) / 100);
  const vendorPayout = amount - platformCommission;

  // Get vendor details with payout settings
  const vendor = await Vendor.findById(booking.vendorId).select(
    "businessName email phone payoutSettings",
  );

  if (!vendor) {
    return NextResponse.json(
      {
        success: false,
        message: "Vendor not found",
      },
      { status: 404 },
    );
  }

  console.warn("[PROCESS-PAYOUT] Payout mode:", payoutMode);
  console.warn("[PROCESS-PAYOUT] Vendor payout settings:", {
    hasSettings: !!vendor.payoutSettings,
    isVerified: vendor.payoutSettings?.isVerified,
    autoPayoutEnabled: vendor.payoutSettings?.autoPayoutEnabled,
    hasFundAccount: !!vendor.payoutSettings?.razorpayFundAccountId,
  });

  // Determine if we should use automatic payout
  const shouldUseAutoPayout =
    payoutMode === "auto" &&
    vendor.payoutSettings?.isVerified &&
    vendor.payoutSettings?.autoPayoutEnabled &&
    vendor.payoutSettings?.razorpayFundAccountId &&
    RazorpayPayoutService.isConfigured();

  if (shouldUseAutoPayout) {
    // AUTOMATIC RAZORPAY PAYOUT
    return await processAutomaticPayout(
      booking,
      vendor,
      amount,
      vendorPayout,
      platformCommission,
      adminNotes,
      req,
    );
  } else {
    // MANUAL PAYOUT
    if (!manualPayoutMethod) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Manual payout method is required when automatic payout is not available",
        },
        { status: 400 },
      );
    }

    return await processManualPayout(
      booking,
      vendor,
      amount,
      vendorPayout,
      platformCommission,
      manualPayoutMethod,
      manualPayoutReference,
      adminNotes,
      req,
    );
  }
}

// Process automatic Razorpay payout
async function processAutomaticPayout(
  booking: any,
  vendor: any,
  amount: number,
  vendorPayout: number,
  platformCommission: number,
  adminNotes: string,
  req: NextRequest,
) {
  try {
    console.warn("[RAZORPAY-AUTO] Initiating automatic payout");

    const payoutMode =
      vendor.payoutSettings.preferredPayoutMode || ("IMPS" as const);

    // Create Razorpay payout
    const razorpayPayout = await RazorpayPayoutService.createPayout({
      account_number: process.env.RAZORPAYX_ACCOUNT_NUMBER || "",
      fund_account_id: vendor.payoutSettings.razorpayFundAccountId,
      amount: vendorPayout * 100, // Convert to paise
      currency: "INR",
      mode: payoutMode,
      purpose: "payout",
      queue_if_low_balance: true,
      reference_id: `booking_${booking._id}`,
      narration: `Payout-${booking._id.toString().slice(-8)}`,
      notes: {
        bookingId: booking._id.toString(),
        vendorId: vendor._id.toString(),
        platformCommission: platformCommission,
      },
    });

    console.warn("[RAZORPAY-AUTO] Payout created:", { payoutId: razorpayPayout.id, status: razorpayPayout.status });

    // Create PayoutLog entry
    const payoutLog = await PayoutLog.findOneAndUpdate(
      { bookingId: booking._id.toString() },
      {
        $set: {
          amount,
          vendorPayout,
          platformCommission,
          method: `Razorpay ${payoutMode}`,
          payoutType: "razorpay_auto",
          status: "processing",
          reference: razorpayPayout.id,
          adminNotes: adminNotes || "Automatic Razorpay payout",
          processedBy: (req as any).user?.id || "system",
          processedAt: new Date(),
          razorpayPayoutId: razorpayPayout.id,
          razorpayStatus: razorpayPayout.status as any,
          razorpayUtr: razorpayPayout.utr,
        },
      },
      { new: true, upsert: true },
    );

    logger.info("Automatic Razorpay payout processed", {
      bookingId: booking._id.toString(),
      payoutLogId: payoutLog._id.toString(),
      razorpayPayoutId: razorpayPayout.id,
      vendorId: booking.vendorId,
      amount: vendorPayout,
      mode: payoutMode,
    });

    return NextResponse.json({
      success: true,
      message: "Automatic payout initiated successfully",
      payoutType: "automatic",
      transaction: {
        transactionId: booking._id.toString(),
        vendorId: booking.vendorId,
        vendorName: vendor.businessName || vendor.email,
        amount: amount,
        vendorPayout: vendorPayout,
        platformCommission: platformCommission,
        transferStatus: razorpayPayout.status,
        manualPayoutMethod: `Razorpay ${payoutMode}`,
        manualPayoutReference: razorpayPayout.id,
        manualPayoutProcessedAt: payoutLog.processedAt.toISOString(),
        adminNotes: adminNotes,
        razorpayPayoutId: razorpayPayout.id,
        razorpayUtr: razorpayPayout.utr,
      },
    });
  } catch (error: any) {
    logger.error("Automatic Razorpay payout failed", {
      error: error.message,
      bookingId: booking._id.toString(),
      vendorId: vendor._id.toString(),
    });

    // Return error with fallback to manual option
    return NextResponse.json(
      {
        success: false,
        message: "Automatic payout failed",
        ...(process.env.NODE_ENV !== "production" && { error: error.message }),
        fallbackToManual: true,
      },
      { status: 500 },
    );
  }
}

// Process manual payout
async function processManualPayout(
  booking: any,
  vendor: any,
  amount: number,
  vendorPayout: number,
  platformCommission: number,
  manualPayoutMethod: string,
  manualPayoutReference: string,
  adminNotes: string,
  req: NextRequest,
) {
  console.warn("[MANUAL-PAYOUT] Processing manual payout");

  // Update the PayoutLog entry (initially created by the atomic lock above)
  const payoutLog = await PayoutLog.findOneAndUpdate(
    { bookingId: booking._id.toString() },
    {
      $set: {
        amount,
        vendorPayout,
        platformCommission,
        method: manualPayoutMethod,
        payoutType: "manual",
        status: "completed",
        reference: manualPayoutReference,
        adminNotes,
        processedBy: (req as any).user?.id || "admin",
        processedAt: new Date(),
      },
    },
    { new: true, upsert: true },
  );

  console.warn("[MANUAL-PAYOUT] PayoutLog created:", payoutLog._id);

  logger.info("Manual booking payout processed", {
    bookingId: booking._id.toString(),
    payoutLogId: payoutLog._id.toString(),
    vendorId: booking.vendorId,
    amount: vendorPayout,
    method: manualPayoutMethod,
    processedBy: (req as any).user?.id,
  });

  return NextResponse.json({
    success: true,
    message: "Manual payout processed successfully",
    payoutType: "manual",
    transaction: {
      transactionId: booking._id.toString(),
      vendorId: booking.vendorId,
      vendorName: vendor.businessName || vendor.email,
      amount: amount,
      vendorPayout: vendorPayout,
      platformCommission: platformCommission,
      transferStatus: "completed",
      manualPayoutMethod: manualPayoutMethod,
      manualPayoutReference: manualPayoutReference,
      manualPayoutProcessedAt: payoutLog.processedAt.toISOString(),
      adminNotes: adminNotes,
    },
  });
}

export const POST = requirePermission(
  PERMISSIONS.PROCESS_PAYOUTS,
  processPayoutHandler,
);
