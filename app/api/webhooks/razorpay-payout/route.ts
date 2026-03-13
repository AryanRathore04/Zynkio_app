/**
 * Razorpay Payout Webhook Handler
 * Handles payout status updates from Razorpay
 */

import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import PayoutLog from "@/models/PayoutLog";
import { serverLogger as logger } from "@/lib/logger";
import crypto from "crypto";
import { adminEvents } from "@/lib/events/admin-events";

export const dynamic = "force-dynamic";

// Verify Razorpay webhook signature
function verifyWebhookSignature(
  webhookBody: string,
  webhookSignature: string,
  webhookSecret: string,
): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(webhookBody)
    .digest("hex");

  // Use timing-safe comparison to prevent timing attacks
  const expectedBuf = Buffer.from(expectedSignature, "hex");
  const receivedBuf = Buffer.from(webhookSignature, "hex");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    // Get raw body for signature verification
    const rawBody = await req.text();
    const webhookSignature = req.headers.get("x-razorpay-signature");
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    // Verify webhook signature — SECURITY: reject if secret is not configured
    if (!webhookSecret) {
      logger.error(
        "SECURITY: Razorpay webhook secret not configured — rejecting request. Set RAZORPAY_WEBHOOK_SECRET env var.",
      );
      return NextResponse.json(
        { success: false, message: "Webhook verification not configured" },
        { status: 500 },
      );
    }

    if (webhookSignature) {
      const isValid = verifyWebhookSignature(
        rawBody,
        webhookSignature,
        webhookSecret,
      );

      if (!isValid) {
        logger.error("Invalid Razorpay webhook signature");
        return NextResponse.json(
          { success: false, message: "Invalid signature" },
          { status: 401 },
        );
      }
    } else {
      logger.error("Missing x-razorpay-signature header");
      return NextResponse.json(
        { success: false, message: "Missing signature" },
        { status: 401 },
      );
    }

    // Parse webhook payload
    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const payoutEntity = payload.payload?.payout?.entity;

    if (!payoutEntity) {
      logger.error("Invalid webhook payload - missing payout entity");
      return NextResponse.json(
        { success: false, message: "Invalid payload" },
        { status: 400 },
      );
    }

    const razorpayPayoutId = payoutEntity.id;

    console.warn("[RAZORPAY-WEBHOOK] Received event:", event, "Payout ID:", razorpayPayoutId);

    // Find the payout log entry
    const payoutLog = await PayoutLog.findOne({ razorpayPayoutId });

    if (!payoutLog) {
      logger.warn("Payout log not found for Razorpay payout", {
        razorpayPayoutId,
      });
      // Return success to acknowledge webhook but log the warning
      return NextResponse.json({
        success: true,
        message: "Payout log not found",
      });
    }

    // SECURITY: Payout status state machine — only allow valid transitions.
    // Prevents replayed webhooks from regressing terminal states.
    const VALID_STATE_TRANSITIONS: Record<string, string[]> = {
      // From → allowed next states
      "processing": ["processed", "failed", "reversed"],
      "processed": ["reversed"], // Only reversal can follow processed
      "failed": ["processing"], // Failed can be retried
      "reversed": [], // Terminal state — no further transitions
    };

    const currentStatus = payoutLog.razorpayStatus || "processing";

    // Map webhook event to target status
    const eventToStatus: Record<string, string> = {
      "payout.processed": "processed",
      "payout.failed": "failed",
      "payout.reversed": "reversed",
      "payout.pending": "processing",
    };

    const targetStatus = eventToStatus[event];

    if (!targetStatus) {
      logger.warn("Unknown Razorpay webhook event", { event });
      return NextResponse.json({ success: true, message: "Unknown event type" });
    }

    // Validate state transition
    const allowedTransitions = VALID_STATE_TRANSITIONS[currentStatus] || [];
    if (currentStatus === targetStatus) {
      // Idempotent — same status, just acknowledge
      logger.info("Duplicate/idempotent webhook event", {
        event,
        razorpayPayoutId,
        currentStatus,
      });
      return NextResponse.json({ success: true, message: "Already in this state" });
    }

    if (!allowedTransitions.includes(targetStatus)) {
      logger.warn("Invalid payout state transition blocked", {
        event,
        razorpayPayoutId,
        currentStatus,
        targetStatus,
        allowedTransitions,
      });
      return NextResponse.json({
        success: true,
        message: `State transition from '${currentStatus}' to '${targetStatus}' is not allowed`,
      });
    }

    // Handle different event types
    switch (event) {
      case "payout.processed":
        // Payout successfully transferred to vendor
        payoutLog.razorpayStatus = "processed";
        payoutLog.status = "completed";
        payoutLog.razorpayUtr = payoutEntity.utr;
        payoutLog.razorpayProcessedAt = new Date(
          payoutEntity.processed_at * 1000,
        );

        await payoutLog.save();

        logger.info("Razorpay payout processed successfully", {
          payoutLogId: payoutLog._id,
          razorpayPayoutId,
          utr: payoutEntity.utr,
        });

        console.warn("[RAZORPAY-WEBHOOK] Payout processed:", { bookingId: payoutLog.bookingId, utr: payoutEntity.utr });
        break;

      case "payout.failed":
        // Payout failed
        payoutLog.razorpayStatus = "failed";
        payoutLog.status = "failed";
        payoutLog.razorpayFailureReason =
          payoutEntity.failure_reason || "Unknown error";

        await payoutLog.save();

        logger.error("Razorpay payout failed", {
          payoutLogId: payoutLog._id,
          razorpayPayoutId,
          failureReason: payoutEntity.failure_reason,
        });

        console.error("[RAZORPAY-WEBHOOK] Payout failed:", { bookingId: payoutLog.bookingId, reason: payoutEntity.failure_reason });

        // Emit admin real-time event for payout failure
        try {
          const User = (await import("../../../../models/User")).default;
          const vendorData = (await User.findById(payoutLog.vendorId)
            .select("businessName firstName lastName email")
            .lean()) as {
            businessName?: string;
            firstName?: string;
            lastName?: string;
            email?: string;
          } | null;

          adminEvents.emitPayoutFailed({
            payoutId: razorpayPayoutId,
            transactionId: razorpayPayoutId,
            vendorId: payoutLog.vendorId.toString(),
            vendorName:
              vendorData?.businessName ||
              (vendorData
                ? `${vendorData.firstName || ""} ${vendorData.lastName || ""}`.trim() ||
                  "Vendor"
                : "Vendor"),
            amount: payoutLog.amount,
            method: "razorpay",
            status: "failed",
            failureReason: payoutEntity.failure_reason || "Unknown error",
            requiresManualIntervention: true,
          });
        } catch (eventError) {
          logger.error("Failed to emit payout failed event", {
            payoutLogId: payoutLog._id,
            error:
              eventError instanceof Error
                ? eventError.message
                : String(eventError),
          });
        }
        break;

      case "payout.reversed":
        // Payout was reversed (bank returned the money)
        payoutLog.razorpayStatus = "reversed";
        payoutLog.status = "reversed";
        payoutLog.razorpayFailureReason = "Payout reversed by bank";

        await payoutLog.save();

        logger.warn("Razorpay payout reversed", {
          payoutLogId: payoutLog._id,
          razorpayPayoutId,
        });

        console.warn("[RAZORPAY-WEBHOOK] Payout reversed:", { bookingId: payoutLog.bookingId });

        // Emit admin real-time event for payout reversal
        try {
          const User = (await import("../../../../models/User")).default;
          const vendorData = (await User.findById(payoutLog.vendorId)
            .select("businessName firstName lastName email")
            .lean()) as {
            businessName?: string;
            firstName?: string;
            lastName?: string;
            email?: string;
          } | null;

          adminEvents.emitPayoutFailed({
            payoutId: razorpayPayoutId,
            transactionId: razorpayPayoutId,
            vendorId: payoutLog.vendorId.toString(),
            vendorName:
              vendorData?.businessName ||
              (vendorData
                ? `${vendorData.firstName || ""} ${vendorData.lastName || ""}`.trim() ||
                  "Vendor"
                : "Vendor"),
            amount: payoutLog.amount,
            method: "razorpay",
            status: "failed",
            failureReason: "Payout reversed by bank",
            requiresManualIntervention: true,
          });
        } catch (eventError) {
          logger.error("Failed to emit payout reversed event", {
            payoutLogId: payoutLog._id,
            error:
              eventError instanceof Error
                ? eventError.message
                : String(eventError),
          });
        }
        break;

      case "payout.pending":
        // Payout is pending — only update if not already advanced
        payoutLog.razorpayStatus = "processing";
        await payoutLog.save();

        console.warn("[RAZORPAY-WEBHOOK] Payout pending:", { bookingId: payoutLog.bookingId });
        break;

      default:
        logger.warn("Unknown Razorpay webhook event", { event });
        console.warn("[RAZORPAY-WEBHOOK] Unknown event:", event);
    }

    // Acknowledge webhook
    return NextResponse.json({
      success: true,
      message: "Webhook processed successfully",
    });
  } catch (error: any) {
    logger.error("Failed to process Razorpay webhook", {
      error: error.message,
      stack: error.stack,
    });

    console.error("[RAZORPAY-WEBHOOK] Error:", error.message);

    // Return 200 to prevent Razorpay from retrying
    // but log the error for investigation
    return NextResponse.json(
      {
        success: false,
        message: "Webhook processing failed",
        ...(process.env.NODE_ENV !== "production" && { error: error.message }),
      },
      { status: 200 }, // Return 200 to acknowledge receipt
    );
  }
}
