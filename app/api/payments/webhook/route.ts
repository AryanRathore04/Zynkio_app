import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import crypto from "crypto";

export const dynamic = "force-dynamic";

/**
 * Razorpay Webhook Handler
 *
 * Handles webhook events from Razorpay:
 * - payment.authorized: Payment successfully authorized
 * - payment.captured: Payment successfully captured
 * - payment.failed: Payment failed
 * - transfer.processed: Transfer to vendor completed
 * - transfer.failed: Transfer to vendor failed
 * - refund.processed: Refund completed
 *
 * IMPORTANT: Webhooks are critical for reliable payment processing
 * They provide server-to-server confirmation of payment status changes
 */

// Verify Razorpay webhook signature
function verifyWebhookSignature(
  body: string,
  signature: string,
  secret: string,
): boolean {
  try {
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    // Use timing-safe comparison to prevent timing attacks
    const expectedBuf = Buffer.from(expectedSignature, "hex");
    const receivedBuf = Buffer.from(signature, "hex");
    if (expectedBuf.length !== receivedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, receivedBuf);
  } catch (error) {
    logger.error("Webhook signature verification failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get raw body and signature
    const body = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!signature) {
      logger.warn("Webhook received without signature");
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    // Verify webhook secret is configured
    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      logger.error("RAZORPAY_WEBHOOK_SECRET not configured");
      return NextResponse.json(
        { error: "Webhook not configured" },
        { status: 500 },
      );
    }

    // Verify signature
    const isValid = verifyWebhookSignature(
      body,
      signature,
      process.env.RAZORPAY_WEBHOOK_SECRET,
    );

    if (!isValid) {
      logger.warn("Invalid webhook signature", {
        signature,
        bodyLength: body.length,
      });
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    // Parse webhook payload
    const payload = JSON.parse(body);
    const event = payload.event;
    const entity =
      payload.payload?.payment?.entity ||
      payload.payload?.transfer?.entity ||
      payload.payload?.refund?.entity;

    logger.info("Webhook received", {
      event,
      entityId: entity?.id,
      amount: entity?.amount,
      status: entity?.status,
    });

    // Connect to database
    try {
      await connectDB();
    } catch (dbError) {
      logger.error("Database connection failed in webhook handler", {
        error: dbError,
      });
      return NextResponse.json(
        { error: "Database connection failed" },
        { status: 503 },
      );
    }

    const Order = (await import("@/models/Order")).default;
    const Booking = (await import("@/models/Booking")).default;
    const { Transaction } = await import("@/models/Transaction");

    // Handle different webhook events
    switch (event) {
      case "payment.authorized":
        // Payment authorized but not captured yet
        logger.info("Payment authorized", {
          paymentId: entity.id,
          orderId: entity.order_id,
          amount: entity.amount / 100, // Convert from paise
        });

        await Order.findOneAndUpdate(
          { razorpayOrderId: entity.order_id },
          {
            razorpayPaymentId: entity.id,
            status: "authorized",
            $push: {
              webhookEvents: {
                event,
                timestamp: new Date(),
                data: entity,
              },
            },
          },
        );
        break;

      case "payment.captured":
        // Payment successfully captured
        logger.info("Payment captured via webhook", {
          paymentId: entity.id,
          orderId: entity.order_id,
          amount: entity.amount / 100,
        });

        // SECURITY: Verify amount matches order before confirming
        const existingOrder = await Order.findOne({ razorpayOrderId: entity.order_id });

        if (existingOrder) {
          const expectedAmountPaise = Math.round(existingOrder.amount * 100);
          if (entity.amount !== expectedAmountPaise) {
            logger.error("SECURITY: Webhook payment amount mismatch!", {
              orderId: entity.order_id,
              paymentId: entity.id,
              expectedAmountPaise,
              webhookAmountPaise: entity.amount,
            });
            // Log the event but do NOT confirm the booking
            await Order.findByIdAndUpdate(existingOrder._id, {
              status: "failed",
              failureReason: `Amount mismatch: expected ${expectedAmountPaise} paise, got ${entity.amount} paise`,
              $push: {
                webhookEvents: {
                  event: event + "_amount_mismatch",
                  timestamp: new Date(),
                  data: entity,
                },
              },
            });
            break;
          }
        }

        // Idempotent update: Only update if not already paid
        const order = await Order.findOneAndUpdate(
          { razorpayOrderId: entity.order_id, status: { $ne: "paid" } },
          {
            razorpayPaymentId: entity.id,
            status: "paid",
            $push: {
              webhookEvents: {
                event,
                timestamp: new Date(),
                data: entity,
              },
            },
          },
          { new: true },
        );

        if (order) {
          // Update booking status (only if not already confirmed)
          await Booking.findOneAndUpdate(
            { _id: order.bookingId, paymentStatus: { $ne: "paid" } },
            {
              paymentStatus: "paid",
              status: "confirmed",
            },
          );

          logger.info("Booking confirmed via webhook", {
            bookingId: order.bookingId,
            orderId: order._id,
          });
        } else {
          // Order was already paid — duplicate webhook, log and skip
          logger.info("Duplicate payment.captured webhook — order already paid", {
            orderId: entity.order_id,
            paymentId: entity.id,
          });

          // Still log the webhook event for audit trail
          await Order.findOneAndUpdate(
            { razorpayOrderId: entity.order_id },
            {
              $push: {
                webhookEvents: {
                  event: event + "_duplicate",
                  timestamp: new Date(),
                  data: entity,
                },
              },
            },
          );
        }
        break;

      case "payment.failed":
        // Payment failed
        logger.warn("Payment failed via webhook", {
          paymentId: entity.id,
          orderId: entity.order_id,
          errorCode: entity.error_code,
          errorDescription: entity.error_description,
        });

        const failedOrder = await Order.findOneAndUpdate(
          { razorpayOrderId: entity.order_id },
          {
            status: "failed",
            failureReason: entity.error_description || "Payment failed",
            $push: {
              webhookEvents: {
                event,
                timestamp: new Date(),
                data: entity,
              },
            },
          },
          { new: true },
        );

        // Also update booking payment status to reflect failed payment
        if (failedOrder) {
          await Booking.findOneAndUpdate(
            { _id: failedOrder.bookingId, paymentStatus: "pending" },
            { paymentStatus: "pending" }, // Keep as pending so customer can retry
          );
        }
        break;

      case "transfer.processed":
        // Transfer to vendor completed successfully
        logger.info("Transfer processed via webhook", {
          transferId: entity.id,
          recipient: entity.recipient,
          amount: entity.amount / 100,
        });

        // Update transaction record
        await Transaction.findOneAndUpdate(
          { transferId: entity.id },
          {
            transferStatus: "completed",
            transferredAt: new Date(),
            $push: {
              webhookEvents: {
                event,
                timestamp: new Date(),
                data: entity,
              },
            },
          },
        );
        break;

      case "transfer.failed":
        // Transfer to vendor failed
        logger.error("Transfer failed via webhook", {
          transferId: entity.id,
          recipient: entity.recipient,
          amount: entity.amount / 100,
          errorCode: entity.error?.code,
          errorDescription: entity.error?.description,
        });

        // Update transaction record
        const transaction = await Transaction.findOneAndUpdate(
          { transferId: entity.id },
          {
            transferStatus: "failed",
            transferFailureReason:
              entity.error?.description || "Transfer failed",
            requiresManualPayout: true,
            $push: {
              webhookEvents: {
                event,
                timestamp: new Date(),
                data: entity,
              },
            },
          },
          { new: true },
        );

        // Send admin notification for failed transfer
        if (transaction) {
          try {
            const { NotificationService } = await import(
              "@/lib/notification-service"
            );
            const Vendor = (await import("@/models/Vendor")).default;
            const booking = await Booking.findById(
              transaction.bookingId,
            ).populate("vendorId", "businessName email");

            if (booking && booking.vendorId) {
              await NotificationService.sendAdminTransferFailureAlert({
                bookingId: transaction.bookingId.toString(),
                vendorId: booking.vendorId.toString(),
                vendorName:
                  (booking.vendorId as any).businessName ||
                  (booking.vendorId as any).email,
                amount: transaction.amount,
                platformCommission: transaction.platformCommission,
                vendorPayout: transaction.vendorPayout || 0,
                failureReason:
                  entity.error?.description || "Transfer API failed",
                transactionId: transaction.transactionId,
              });
            }
          } catch (notificationError) {
            logger.error("Failed to send transfer failure notification", {
              error:
                notificationError instanceof Error
                  ? notificationError.message
                  : String(notificationError),
              transactionId: transaction.transactionId,
            });
          }
        }
        break;

      case "refund.processed":
        // Refund completed
        logger.info("Refund processed via webhook", {
          refundId: entity.id,
          paymentId: entity.payment_id,
          amount: entity.amount / 100,
        });

        // Idempotent update: Only update if not already refunded
        const refundUpdateResult = await Order.findOneAndUpdate(
          { razorpayPaymentId: entity.payment_id, status: { $ne: "refunded" } },
          {
            status: "refunded",
            refundId: entity.id,
            refundAmount: entity.amount / 100,
            $push: {
              webhookEvents: {
                event,
                timestamp: new Date(),
                data: entity,
              },
            },
          },
          { new: true },
        );

        if (refundUpdateResult) {
          // Update booking status (only if not already refunded/cancelled)
          await Booking.findOneAndUpdate(
            { _id: refundUpdateResult.bookingId, paymentStatus: { $ne: "refunded" } },
            {
              paymentStatus: "refunded",
              status: "cancelled",
            },
          );

          logger.info("Booking refunded via webhook", {
            bookingId: refundUpdateResult.bookingId,
            refundId: entity.id,
          });
        } else {
          // Duplicate refund webhook or already refunded
          logger.info("Duplicate refund.processed webhook — order already refunded", {
            paymentId: entity.payment_id,
            refundId: entity.id,
          });

          // Still log webhook event for audit trail
          await Order.findOneAndUpdate(
            { razorpayPaymentId: entity.payment_id },
            {
              $push: {
                webhookEvents: {
                  event: event + "_duplicate",
                  timestamp: new Date(),
                  data: entity,
                },
              },
            },
          );
        }
        break;

      default:
        logger.info("Unhandled webhook event", {
          event,
          entityId: entity?.id,
        });
    }

    // Always return 200 OK to acknowledge receipt
    return NextResponse.json({
      success: true,
      message: "Webhook processed",
      event,
    });
  } catch (error) {
    logger.error("Webhook processing failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    // Determine if error is retryable (infrastructure) vs application-level
    const isRetryable =
      error instanceof Error &&
      (error.message.includes("ECONNREFUSED") ||
        error.message.includes("ETIMEDOUT") ||
        error.message.includes("Database connection failed") ||
        error.message.includes("ENOTFOUND") ||
        error.message.includes("buffering timed out"));

    if (isRetryable) {
      // Return 500 so Razorpay retries the webhook
      return NextResponse.json(
        {
          success: false,
          error: "Temporary processing failure - will retry",
        },
        { status: 500 },
      );
    }

    // For application-level errors (parse errors, etc.), return 200 to prevent infinite retries
    return NextResponse.json(
      {
        success: false,
        error: "Webhook processing failed",
      },
      { status: 200 },
    );
  }
}

// Webhook endpoint does not expose GET - only POST is supported
// This prevents information disclosure about the endpoint's existence
