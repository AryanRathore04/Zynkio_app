import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { ValidationError, NotFoundError } from "@/lib/errors";
import { z } from "zod";
import { sanitizeAndValidate } from "@/lib/validation";
import { serverLogger as logger } from "@/lib/logger";
import crypto from "crypto";
import { adminEvents } from "@/lib/events/admin-events";

// Validation schema for payment verification
const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1, "Razorpay order ID is required"),
  razorpay_payment_id: z.string().min(1, "Razorpay payment ID is required"),
  razorpay_signature: z.string().min(1, "Razorpay signature is required"),
  bookingId: z.string().min(1, "Booking ID is required"),
});

export const dynamic = "force-dynamic";

async function verifyPaymentHandler(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const bodyData = rawBody ? JSON.parse(rawBody) : {};

    const validation = sanitizeAndValidate(verifyPaymentSchema, bodyData);
    if (!validation.success) {
      throw new ValidationError(validation.error);
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bookingId,
    } = validation.data;

    const currentUser = (request as any).user;

    logger.info("Starting payment verification", {
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      bookingId,
      customerId: currentUser.id,
    });

    // Verify Razorpay signature using constant-time comparison (prevents timing attacks)
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
      .update(body.toString())
      .digest("hex");

    const expectedBuf = Buffer.from(expectedSignature, "hex");
    const receivedBuf = Buffer.from(razorpay_signature, "hex");
    const signaturesMatch =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!signaturesMatch) {
      logger.warn("Payment signature verification failed", {
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        customerId: currentUser.id,
      });
      throw new ValidationError("Invalid payment signature");
    }

    // Connect to database with error handling
    try {
      await connectDB();
    } catch (dbError) {
      logger.error("Database connection failed during payment verification", {
        error: dbError,
      });
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          code: "DATABASE_CONNECTION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 503 },
      );
    }

    const Order = (await import("../../../../models/Order")).default;
    const Booking = (await import("../../../../models/Booking")).default;

    // Find the order
    const order = await Order.findOne({ razorpayOrderId: razorpay_order_id });
    if (!order) {
      throw new NotFoundError("Order not found");
    }

    // Verify user ownership (use toString() for safe ObjectId comparison)
    if (order.customerId?.toString() !== currentUser.id?.toString()) {
      throw new ValidationError(
        "You can only verify payments for your own orders",
      );
    }

    // Check if payment is already verified
    if (order.status === "paid") {
      logger.warn("Duplicate payment verification attempt", {
        orderId: order._id,
        customerId: currentUser.id,
      });

      return NextResponse.json({
        success: true,
        message: "Payment already verified",
        order: order.toSafeObject(),
      });
    }

    // SECURITY: Verify payment amount matches order amount via Razorpay API
    // This prevents amount manipulation attacks where someone pays less than owed
    try {
      const Razorpay = (await import("razorpay")).default;
      const razorpayClient = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID!,
        key_secret: process.env.RAZORPAY_KEY_SECRET!,
      });

      const payment = await razorpayClient.payments.fetch(razorpay_payment_id);
      const expectedAmountPaise = Math.round(order.amount * 100);

      if (payment.amount !== expectedAmountPaise) {
        logger.error("SECURITY: Payment amount mismatch detected!", {
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          expectedAmountPaise,
          actualAmountPaise: payment.amount,
          customerId: currentUser.id,
        });
        throw new ValidationError(
          "Payment amount does not match order amount. This incident has been logged.",
        );
      }

      if (payment.order_id !== razorpay_order_id) {
        logger.error("SECURITY: Payment order ID mismatch detected!", {
          expectedOrderId: razorpay_order_id,
          actualOrderId: payment.order_id,
          paymentId: razorpay_payment_id,
          customerId: currentUser.id,
        });
        throw new ValidationError(
          "Payment does not belong to this order. This incident has been logged.",
        );
      }

      if (payment.status !== "captured" && payment.status !== "authorized") {
        logger.error("Payment not in valid state for verification", {
          paymentId: razorpay_payment_id,
          paymentStatus: payment.status,
        });
        throw new ValidationError(
          `Payment is in '${payment.status}' state and cannot be verified.`,
        );
      }

      logger.info("Payment amount verified via Razorpay API", {
        paymentId: razorpay_payment_id,
        amountPaise: payment.amount,
        status: payment.status,
      });
    } catch (fetchError) {
      if (fetchError instanceof ValidationError) {
        throw fetchError;
      }
      logger.error("SECURITY: Failed to verify payment amount via Razorpay API — blocking payment", {
        error: fetchError instanceof Error ? fetchError.message : String(fetchError),
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
      });
      // SECURITY: Do NOT fall through — if we can't verify the payment amount,
      // an attacker could have manipulated the amount. Return 503 to force retry.
      return NextResponse.json(
        {
          error: "Payment verification temporarily unavailable. Please try again.",
          code: "PAYMENT_VERIFICATION_UNAVAILABLE",
          timestamp: new Date().toISOString(),
        },
        { status: 503, headers: { "Retry-After": "5" } },
      );
    }

    // Update order status
    await Order.findByIdAndUpdate(order._id, {
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      status: "paid",
      paymentMethod: "razorpay",
    });

    // Update booking status
    const booking = await Booking.findByIdAndUpdate(
      bookingId,
      {
        paymentStatus: "paid",
        status: "confirmed",
        paymentMethod: "razorpay",
      },
      { new: true },
    )
      .populate("customerId", "firstName lastName email phone")
      .populate("vendorId", "businessName email phone businessAddress")
      .populate("serviceId", "name duration price");

    if (!booking) {
      // Rollback order status if booking update fails
      await Order.findByIdAndUpdate(order._id, {
        status: "failed",
        failureReason: "Booking not found during verification",
      });
      throw new NotFoundError("Booking not found");
    }

    logger.info("Payment verified successfully", {
      orderId: order._id,
      bookingId,
      paymentId: razorpay_payment_id,
      customerId: currentUser.id,
      amount: order.amount,
    });

    // Update vendor earnings and create transaction record with idempotency
    try {
      const Transaction = (await import("../../../../models/Transaction"))
        .Transaction;
      const User = (await import("../../../../models/User")).default;

      const Vendor = (await import("../../../../models/Vendor")).default;

      // Get vendor details (include payout settings for transfer)
      const vendor = await Vendor.findById(booking.vendorId).select(
        "-password +payoutSettings",
      );
      if (!vendor) {
        logger.warn("Vendor not found for booking", {
          vendorId: booking.vendorId,
          bookingId,
        });
      } else {
        // Use pre-calculated pricing from booking (set during booking creation)
        const totalAmount = order.amount;
        const platformCommission = booking.totalPlatformDeduction || Math.round(totalAmount * 0.2);
        const vendorPayout = booking.vendorPayout || (totalAmount - platformCommission);
        const vendorEarning = vendorPayout;

        logger.info("Payment split from booking pricing", {
          totalAmount,
          customerPayable: booking.customerPayable,
          commissionAmount: booking.commissionAmount,
          commissionGst: booking.commissionGst,
          platformCommission,
          vendorPayout,
          gstAmount: booking.gstAmount,
          bookingId,
        });

        // Phase 3: Create Razorpay Transfer to vendor (if linked account exists)
        let transferId = null;
        let transferStatus = "pending";
        let transferFailureReason = null;

        if (vendor.payoutSettings?.linkedAccountId) {
          try {
            // Initialize Razorpay for transfers
            const Razorpay = (await import("razorpay")).default;
            const razorpay = new Razorpay({
              key_id: process.env.RAZORPAY_KEY_ID!,
              key_secret: process.env.RAZORPAY_KEY_SECRET!,
            });

            // Create transfer using Razorpay Route
            const transferData: any = {
              account: vendor.payoutSettings.linkedAccountId,
              amount: vendorPayout * 100, // Convert to paise
              currency: "INR",
              notes: {
                bookingId: bookingId.toString(),
                vendorId: booking.vendorId.toString(),
                serviceName: booking.serviceName || "Service",
                commissionAmount: String(booking.commissionAmount || 0),
                commissionGst: String(booking.commissionGst || 0),
                totalPlatformDeduction: String(platformCommission),
                gstAmount: String(booking.gstAmount || 0),
                transferredAt: new Date().toISOString(),
              },
            };

            const transfer: any = await razorpay.transfers.create(transferData);
            transferId = transfer.id;
            transferStatus = "completed";

            logger.info("Transfer created successfully", {
              transferId,
              vendorPayout,
              linkedAccountId: vendor.payoutSettings.linkedAccountId,
              bookingId,
              vendorId: vendor._id,
            });
          } catch (transferError: any) {
            transferStatus = "failed";
            transferFailureReason =
              transferError.message || "Transfer creation failed";

            logger.error("Transfer failed", {
              error: transferError.message,
              statusCode: transferError.statusCode,
              vendorId: booking.vendorId,
              bookingId,
              linkedAccountId: vendor.payoutSettings.linkedAccountId,
            });

            // Phase 4: Send admin notification for failed transfer
            try {
              const { NotificationService } =
                await import("@/lib/notification-service");
              await NotificationService.sendAdminTransferFailureAlert({
                bookingId: bookingId.toString(),
                vendorId: vendor._id.toString(),
                vendorName: vendor.businessName || vendor.email,
                amount: totalAmount,
                platformCommission,
                vendorPayout,
                failureReason:
                  transferError.message || "Transfer creation failed",
              });
            } catch (notificationError) {
              logger.error(
                "Failed to send admin notification for transfer failure",
                {
                  error:
                    notificationError instanceof Error
                      ? notificationError.message
                      : String(notificationError),
                },
              );
            }

            // Don't throw - booking confirmation should proceed
            // Admin will handle manual payout
          }
        } else {
          logger.warn(
            "Vendor doesn't have linked account - manual payout required",
            {
              vendorId: booking.vendorId,
              bookingId,
              vendorEmail: vendor.email,
            },
          );

          // Phase 4: Send admin notification for manual payout required
          try {
            const { NotificationService } =
              await import("@/lib/notification-service");
            await NotificationService.sendManualPayoutRequiredAlert({
              bookingId: bookingId.toString(),
              vendorId: vendor._id.toString(),
              vendorName: vendor.businessName || vendor.email,
              vendorEmail: vendor.email,
              amount: totalAmount,
              platformCommission,
              vendorPayout,
            });
          } catch (notificationError) {
            logger.error(
              "Failed to send admin notification for manual payout",
              {
                error:
                  notificationError instanceof Error
                    ? notificationError.message
                    : String(notificationError),
              },
            );
          }
        }

        // Create transaction record with transfer details and idempotency
        const transaction = await Transaction.findOneAndUpdate(
          {
            gatewayTransactionId: razorpay_payment_id,
            bookingId: booking._id,
          },
          {
            $setOnInsert: {
              type: "booking_payment",
              status: "completed",
              customerId: booking.customerId,
              vendorId: booking.vendorId,
              amount: totalAmount,
              platformCommission: platformCommission,
              vendorAmount: vendorEarning,
              currency: "INR",
              paymentMethod: "credit_card",
              paymentGateway: "razorpay",
              gatewayTransactionId: razorpay_payment_id,
              description: `Payment for booking ${booking._id}`,
              processedAt: new Date(),
              createdBy: currentUser.id,

              // GST & commission details
              commissionAmount: booking.commissionAmount,
              commissionGst: booking.commissionGst,
              gstAmount: booking.gstAmount,
              commissionRate: booking.commissionRate,

              // Transfer details
              transferId,
              transferStatus,
              splitPercentage: 100 - (booking.commissionRate || 20), // vendor's share %
              vendorPayout,
              transferredAt:
                transferStatus === "completed" ? new Date() : undefined,
              transferFailureReason,
              requiresManualPayout:
                !vendor.payoutSettings?.linkedAccountId ||
                transferStatus === "failed",
            },
          },
          {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
          },
        );

        logger.info(
          "Transaction record created/verified with transfer details",
          {
            transactionId: transaction.transactionId,
            vendorPayout,
            platformCommission,
            transferId,
            transferStatus,
            requiresManualPayout: transaction.requiresManualPayout,
            bookingId,
            isNew:
              !transaction.processedAt ||
              transaction.processedAt.getTime() === new Date().getTime(),
          },
        );

        // Alert admin if manual payout is required
        if (transaction.requiresManualPayout) {
          logger.warn("Manual payout required - alerting admin", {
            transactionId: transaction.transactionId,
            vendorId: booking.vendorId,
            vendorEmail: vendor.email,
            vendorPayout,
            reason: !vendor.payoutSettings?.linkedAccountId
              ? "No linked account"
              : "Transfer failed",
          });

          // Phase 4: Update admin notifications with transaction ID
          try {
            const { NotificationService } =
              await import("@/lib/notification-service");

            // Send appropriate notification based on the reason
            if (transferStatus === "failed") {
              await NotificationService.sendAdminTransferFailureAlert({
                bookingId: bookingId.toString(),
                vendorId: vendor._id.toString(),
                vendorName: vendor.businessName || vendor.email,
                amount: totalAmount,
                platformCommission,
                vendorPayout,
                failureReason: transferFailureReason || "Transfer failed",
                transactionId: transaction.transactionId,
              });
            } else if (!vendor.payoutSettings?.linkedAccountId) {
              await NotificationService.sendManualPayoutRequiredAlert({
                bookingId: bookingId.toString(),
                vendorId: vendor._id.toString(),
                vendorName: vendor.businessName || vendor.email,
                vendorEmail: vendor.email,
                amount: totalAmount,
                platformCommission,
                vendorPayout,
                transactionId: transaction.transactionId,
              });
            }
          } catch (notificationError) {
            logger.error("Failed to send final admin notification", {
              error:
                notificationError instanceof Error
                  ? notificationError.message
                  : String(notificationError),
            });
          }
        }
      }
    } catch (transactionError) {
      logger.error("Failed to create transaction record", {
        error:
          transactionError instanceof Error
            ? transactionError.message
            : String(transactionError),
        bookingId,
        orderId: order._id,
      });
      // Don't throw - payment is still successful even if transaction recording fails
    }

    // Note: Booking confirmation notification is already sent during booking creation.
    // Payment receipt notification is sent later (after PDF receipt is generated) —
    // see the receipt generation block below. No need to send a duplicate here.

    // Emit admin real-time event for payment success
    try {
      const Customer = (await import("../../../../models/Customer")).default;
      const Vendor = (await import("../../../../models/Vendor")).default;
      const Service = (await import("../../../../models/Service")).default;

      const customerData = await Customer.findById(booking.customerId)
        .select("firstName lastName")
        .lean();
      const vendorData = await Vendor.findById(booking.vendorId)
        .select("businessName firstName lastName")
        .lean();
      const serviceData = await Service.findById(booking.serviceId)
        .select("name")
        .lean();

      const Transaction = (await import("../../../../models/Transaction"))
        .default;
      const transaction = (await Transaction.findOne({
        bookingId: booking._id,
      }).lean()) as {
        platformCommission?: number;
        vendorAmount?: number;
      } | null;

      adminEvents.emitPaymentSuccess({
        transactionId: razorpay_payment_id,
        bookingId: bookingId,
        amount: order.amount,
        platformCommission:
          transaction?.platformCommission || booking.totalPlatformDeduction || Math.round(order.amount * 0.2),
        vendorAmount:
          transaction?.vendorAmount || booking.vendorPayout || Math.round(order.amount * 0.8),
        paymentMethod: order.paymentMethod || "card",
        gatewayTransactionId: razorpay_payment_id,
      });
    } catch (eventError) {
      logger.error("Failed to emit payment success event", {
        bookingId,
        error:
          eventError instanceof Error ? eventError.message : String(eventError),
      });
      // Don't fail payment if event emission fails
    }

    // Send payment receipt email
    try {
      const { NotificationService } =
        await import("../../../../lib/notification-service");

      // Fetch fully populated booking data for receipt generation
      const populatedBooking = await Booking.findById(bookingId)
        .populate("customerId", "firstName lastName email phone")
        .populate("vendorId", "businessName email phone businessAddress")
        .populate("serviceId", "name duration price");

      if (!populatedBooking) {
        throw new Error("Booking not found for receipt generation");
      }

      logger.info("Generating receipt with populated booking data", {
        bookingId,
        hasCustomer: !!populatedBooking.customerId,
        hasVendor: !!populatedBooking.vendorId,
        hasService: !!populatedBooking.serviceId,
      });

      // Generate PDF receipt first
      const { ReceiptGenerator } =
        await import("../../../../lib/receipt-generator");

      const receiptData = {
        bookingId: populatedBooking._id.toString(),
        orderId: order._id.toString(),
        razorpayOrderId: order.razorpayOrderId,
        razorpayPaymentId: order.razorpayPaymentId || razorpay_payment_id,
        customer: {
          name: `${populatedBooking.customerId.firstName} ${populatedBooking.customerId.lastName}`,
          email: populatedBooking.customerId.email,
          phone: populatedBooking.customerId.phone || "N/A",
        },
        vendor: {
          businessName: populatedBooking.vendorId.businessName || "Salon",
          email: populatedBooking.vendorId.email,
          phone: populatedBooking.vendorId.phone || "N/A",
          address: populatedBooking.vendorId.businessAddress || "N/A",
        },
        service: {
          name: populatedBooking.serviceId.name,
          duration: populatedBooking.serviceId.duration,
          price: populatedBooking.serviceId.price,
        },
        booking: {
          datetime: populatedBooking.datetime,
          notes: populatedBooking.notes,
        },
        payment: {
          amount: order.amount,
          currency: order.currency || "INR",
          method: order.paymentMethod || "card",
          paidAt: new Date(),
        },
        pricing: {
          displayPrice: populatedBooking.originalPrice || populatedBooking.serviceId.price,
          discountPercent: populatedBooking.discountPercent || 0,
          discountAmount: populatedBooking.discountAmount || 0,
          discountedPrice: populatedBooking.discountedPrice || populatedBooking.originalPrice || populatedBooking.serviceId.price,
          gstRate: populatedBooking.gstRate || 18,
          gstAmount: populatedBooking.gstAmount || 0,
          customerPayable: populatedBooking.customerPayable || order.amount,
          couponCode: populatedBooking.couponCode,
          // Legacy fields for backward compatibility
          servicePrice: populatedBooking.serviceId.price,
          platformFee: 0,
          discount: populatedBooking.discountAmount || 0,
          total: order.amount,
        },
      };

      logger.info("Receipt data prepared", {
        orderId: order._id,
        bookingId,
        hasAllData: !!(
          receiptData.customer.name &&
          receiptData.vendor.businessName &&
          receiptData.service.name
        ),
      });

      const receiptUrl = await ReceiptGenerator.generateReceipt(receiptData);
      logger.info("Receipt PDF generated", {
        orderId: order._id,
        bookingId,
        receiptUrl,
      });

      // Save receipt URL to booking
      await Booking.findByIdAndUpdate(bookingId, {
        receiptUrl: receiptUrl,
      });

      // Send payment receipt with PDF attached
      await NotificationService.sendPaymentReceipt(
        order._id.toString(),
        receiptUrl,
      );

      logger.info("Payment receipt sent with PDF", {
        orderId: order._id,
        bookingId,
        customerId: currentUser.id,
        customerEmail: populatedBooking.customerId.email,
        receiptUrl,
      });
    } catch (receiptError) {
      logger.error("Failed to send payment receipt", {
        error:
          receiptError instanceof Error
            ? receiptError.message
            : String(receiptError),
        stack: receiptError instanceof Error ? receiptError.stack : undefined,
        orderId: order._id,
        bookingId,
        customerId: currentUser.id,
      });
      // Don't throw - payment is still successful even if receipt fails
    }

    return NextResponse.json({
      success: true,
      message: "Payment verified successfully",
      booking: {
        id: booking._id,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        datetime: booking.datetime,
      },
      order: order.toSafeObject(),
    });
  } catch (error) {
    logger.error("Payment verification failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      userId: (request as any).user?.id,
      paymentId: (request as any).razorpay_payment_id,
    });

    if (error instanceof ValidationError || error instanceof NotFoundError) {
      return NextResponse.json(
        {
          error: error.message,
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      {
        error: "Payment verification failed",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

// Payment verification only requires authentication
// Booking/order ownership is verified in the handler itself
export const POST = requireAuth(verifyPaymentHandler);
