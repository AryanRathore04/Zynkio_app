import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import { NotFoundError, ValidationError, ConflictError } from "@/lib/errors";
import { adminEvents } from "@/lib/events/admin-events";

export const dynamic = "force-dynamic";

/**
 * Valid booking status transitions (state machine).
 * Maps each status to the set of statuses it can transition to.
 */
const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled", "no_show"],
  completed: [], // terminal state
  cancelled: [], // terminal state
  no_show: [],   // terminal state
};

function validateStatusTransition(
  currentStatus: string,
  newStatus: string,
): { valid: boolean; message?: string } {
  const allowed = VALID_STATUS_TRANSITIONS[currentStatus];
  if (!allowed) {
    return {
      valid: false,
      message: `Unknown current booking status: "${currentStatus}"`,
    };
  }
  if (!allowed.includes(newStatus)) {
    return {
      valid: false,
      message: `Cannot transition booking from "${currentStatus}" to "${newStatus}". Allowed transitions: ${allowed.length > 0 ? allowed.join(", ") : "none (terminal state)"}`,
    };
  }
  return { valid: true };
}

async function getBookingByIdHandler(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const params = await context.params;
    const bookingId = params.id;

    // Authenticated user
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;
    if (!currentUser) {
      return NextResponse.json(
        {
          error: "Authentication required",
          code: "UNAUTHORIZED",
          timestamp: new Date().toISOString(),
        },
        { status: 401 },
      );
    }

    // Connect to database
    try {
      await connectDB();
    } catch (dbError) {
      logger.error("Database connection failed", { error: dbError });
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          code: "DATABASE_CONNECTION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 503 },
      );
    }

    const Booking = (await import("../../../../models/Booking")).default;

    // Fetch booking with populated fields
    const booking: any = await Booking.findById(bookingId)
      .populate("serviceId", "name price duration description")
      .populate("vendorId", "businessName businessAddress phone email")
      .populate("customerId", "firstName lastName email phone")
      .populate(
        "staffId",
        "firstName lastName email phone gender specialization",
      )
      .lean();

    if (!booking) {
      return NextResponse.json(
        {
          error: "Booking not found",
          code: "BOOKING_NOT_FOUND",
          timestamp: new Date().toISOString(),
        },
        { status: 404 },
      );
    }

    // Authorization check - user must be the customer or vendor of this booking
    const bookingCustomerId =
      (booking.customerId as any)?._id?.toString() ||
      (booking.customerId as any)?.toString();
    const bookingVendorId =
      (booking.vendorId as any)?._id?.toString() ||
      (booking.vendorId as any)?.toString();

    const isAuthorized =
      bookingCustomerId === currentUser.id ||
      bookingVendorId === currentUser.id ||
      currentUser.userType === "admin";

    if (!isAuthorized) {
      return NextResponse.json(
        {
          error: "Access denied",
          code: "FORBIDDEN",
          timestamp: new Date().toISOString(),
        },
        { status: 403 },
      );
    }

    // Format response for booking-success page
    const service = booking.serviceId as any;
    const vendor = booking.vendorId as any;
    const customer = booking.customerId as any;
    const staff = booking.staffId as any;

    const formattedBooking = {
      id: booking._id.toString(),
      serviceName: service?.name || "Service",
      servicePrice: service?.price || booking.totalPrice,
      serviceDuration: service?.duration || booking.duration,
      serviceDescription: service?.description,
      vendorName: vendor?.businessName || "Vendor",
      vendorAddress: vendor?.businessAddress?.street
        ? `${vendor.businessAddress.street}, ${vendor.businessAddress.city}, ${vendor.businessAddress.state}`
        : vendor?.businessAddress?.city || "Location",
      vendorPhone: vendor?.phone,
      vendorEmail: vendor?.email,
      // Vendor location for map display on booking success page
      vendorLocation: vendor?.businessAddress?.location?.coordinates
        ? {
            latitude: vendor.businessAddress.location.coordinates[1],
            longitude: vendor.businessAddress.location.coordinates[0],
          }
        : vendor?.businessAddress?.latitude && vendor?.businessAddress?.longitude
        ? {
            latitude: vendor.businessAddress.latitude,
            longitude: vendor.businessAddress.longitude,
          }
        : null,
      customerName: customer
        ? `${customer.firstName} ${customer.lastName}`
        : "Customer",
      customerEmail: customer?.email,
      customerPhone: customer?.phone,
      staffName: staff
        ? `${staff.firstName || ""} ${staff.lastName || ""}`.trim() || undefined
        : undefined,
      staffPhone: staff?.phone,
      datetime: booking.datetime,
      status: booking.status,
      totalPrice: booking.totalPrice,
      originalPrice: booking.originalPrice,
      discountAmount: booking.discountAmount || 0,
      discountPercent: booking.discountPercent || 0,
      couponCode: booking.couponCode,
      notes: booking.notes,
      paymentStatus: booking.paymentStatus,
      isHomeService: booking.isHomeService || false,
      cancellationReason: booking.cancellationReason,
      // GST & pricing breakdown
      gstRate: booking.gstRate || 18,
      gstAmount: booking.gstAmount || 0,
      discountedPrice: booking.discountedPrice || booking.totalPrice,
      customerPayable: booking.customerPayable || booking.totalPrice,
      commissionRate: booking.commissionRate,
      receiptUrl: booking.receiptUrl,
      createdAt: booking.createdAt,
    };

    logger.info("Booking fetched successfully", {
      bookingId,
      userId: currentUser.id,
    });

    return NextResponse.json({
      success: true,
      booking: formattedBooking,
    });
  } catch (error) {
    logger.error("Fetch booking error:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      {
        error: "Failed to fetch booking",
        code: "BOOKING_FETCH_ERROR",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

export const GET = requireAuth(getBookingByIdHandler as any);

/**
 * PATCH /api/bookings/[id]
 * Cancel a booking and initiate refund if payment was made
 */
async function cancelBookingHandler(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const params = await context.params;
    const bookingId = params.id;

    // Authenticated user
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;
    if (!currentUser) {
      return NextResponse.json(
        {
          error: "Authentication required",
          code: "UNAUTHORIZED",
          timestamp: new Date().toISOString(),
        },
        { status: 401 },
      );
    }

    // Connect to database
    try {
      await connectDB();
    } catch (dbError) {
      logger.error("Database connection failed during cancellation", {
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

    const Booking = (await import("../../../../models/Booking")).default;

    // Fetch booking
    const booking: any = await Booking.findById(bookingId)
      .populate("vendorId", "businessName email")
      .populate("customerId", "firstName lastName email");

    if (!booking) {
      throw new NotFoundError("Booking not found");
    }

    // Authorization check - customer, vendor, or admin can cancel
    const bookingCustomerId =
      (booking.customerId as any)?._id?.toString() ||
      (booking.customerId as any)?.toString();
    const bookingVendorId =
      (booking.vendorId as any)?._id?.toString() ||
      (booking.vendorId as any)?.toString();

    const isCustomer = bookingCustomerId === currentUser.id;
    const isVendor = bookingVendorId === currentUser.id;
    const isAdmin = currentUser.userType === "admin";

    if (!isCustomer && !isVendor && !isAdmin) {
      logger.warn("Unauthorized cancellation attempt", {
        bookingId,
        userId: currentUser.id,
        userType: currentUser.userType,
        bookingCustomerId,
        bookingVendorId,
      });
      return NextResponse.json(
        {
          error: "You are not authorized to cancel this booking",
          code: "FORBIDDEN",
          timestamp: new Date().toISOString(),
        },
        { status: 403 },
      );
    }

    // Validate status transition using state machine
    const transition = validateStatusTransition(booking.status, "cancelled");
    if (!transition.valid) {
      throw new ConflictError(transition.message || "Invalid status transition");
    }

    // Check cancellation policy - tiered refund based on time before booking
    // Vendors and admins can cancel anytime with full refund
    const bookingDateTime = new Date(booking.datetime);
    const now = new Date();
    const hoursUntilBooking =
      (bookingDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);

    // Parse optional cancellation reason from request body
    let cancellationReason = "User initiated cancellation";
    try {
      const bodyText = await request.text();
      if (bodyText) {
        const body = JSON.parse(bodyText);
        if (body.reason && typeof body.reason === "string") {
          cancellationReason = body.reason.substring(0, 500);
        }
      }
    } catch {
      // No body or invalid JSON - use default reason
    }

    if (isCustomer && hoursUntilBooking < 2) {
      throw new ValidationError(
        "Cannot cancel bookings within 2 hours of scheduled time. Please contact the vendor directly.",
      );
    }

    // Determine refund percentage based on cancellation timing (customer only)
    // Vendors/admins always get full refund for their cancellations
    let refundPercentage = 100;
    if (isCustomer) {
      if (hoursUntilBooking >= 24) {
        refundPercentage = 100; // Full refund: 24+ hours before
      } else if (hoursUntilBooking >= 12) {
        refundPercentage = 75; // 75% refund: 12-24 hours before
      } else if (hoursUntilBooking >= 4) {
        refundPercentage = 50; // 50% refund: 4-12 hours before
      } else if (hoursUntilBooking >= 2) {
        refundPercentage = 25; // 25% refund: 2-4 hours before
      }
    }

    // Update booking status to cancelled
    booking.status = "cancelled";
    booking.cancelledAt = new Date();
    booking.cancelledBy = currentUser.id;
    booking.cancellationReason = cancellationReason;
    booking.updatedAt = new Date();
    await booking.save();

    logger.info("Booking cancelled", {
      bookingId,
      customerId: currentUser.id,
      vendorId: booking.vendorId,
      hoursUntilBooking,
      refundPercentage,
      cancellationReason,
    });

    // Handle refund if booking was paid
    let refundStatus = "not_applicable";
    let refundAmount = 0;
    if (booking.paymentStatus === "paid") {
      try {
        // Create refund record
        const Order = (await import("../../../../models/Order")).default;
        const order = await Order.findOne({ bookingId: booking._id });

        if (order && order.razorpayPaymentId) {
          // SECURITY: Check if a refund has already been issued for this order
          // Prevents double-refund attacks from concurrent cancellation requests
          if (order.refundId) {
            logger.warn("Refund already issued for this order — skipping duplicate refund", {
              bookingId,
              orderId: order._id,
              existingRefundId: order.refundId,
            });
            refundStatus = "already_refunded";
          } else {
          // Update booking payment status to refund_pending
          booking.paymentStatus = "refund_pending";
          await booking.save();

          // Calculate refund amount based on tiered policy
          const fullAmountInPaise = Math.round(order.amount * 100);
          const refundAmountInPaise = Math.round(fullAmountInPaise * (refundPercentage / 100));
          refundAmount = refundAmountInPaise / 100;

          logger.info("Initiating refund for cancelled booking", {
            bookingId,
            orderId: order._id,
            fullAmount: order.amount,
            refundPercentage,
            refundAmount,
            razorpayPaymentId: order.razorpayPaymentId,
          });

          try {
            const { RazorpayPaymentService } =
              await import("@/lib/razorpay-payment-service");

            const refund = await RazorpayPaymentService.processRefund(
              order.razorpayPaymentId,
              {
                amount: refundAmountInPaise,
                notes: {
                  reason: cancellationReason,
                  bookingId: booking._id.toString(),
                  cancelledBy: currentUser.id,
                  refundPercentage: String(refundPercentage),
                  hoursBeforeBooking: String(Math.round(hoursUntilBooking)),
                },
              },
            );

            // Update Booking
            booking.paymentStatus = "refunded";
            await booking.save();

            // Update Order
            order.status = "refunded";
            order.refundId = refund.id;
            order.refundAmount = refund.amount / 100; // Store as major unit
            await order.save();

            refundStatus = "refunded";

            logger.info("Refund processed successfully", {
              bookingId,
              refundId: refund.id,
            });
          } catch (apiError: any) {
            logger.error("Razorpay refund API failed", {
              error: apiError.message,
              bookingId,
            });

            // Update Booking
            booking.paymentStatus = "refund_failed";
            await booking.save();

            // Update Order
            order.status = "refund_failed";
            // Store failure reason if possible, or log it.
            // Order schema has failureReason, usually for payment failure.
            // reusing it for refund failure when status is refund_failed seems appropriate.
            order.failureReason = `Refund failed: ${apiError.message}`;
            await order.save();

            refundStatus = "refund_failed";
          }
          } // Close the else block (no existing refund)
        }
      } catch (refundError) {
        logger.error("Failed to initiate refund process", {
          error:
            refundError instanceof Error
              ? refundError.message
              : String(refundError),
          bookingId,
        });
        // Don't fail cancellation if refund fails - booking is still cancelled
        refundStatus = "refund_failed";
      }
    }

    // Send cancellation notification to vendor and customer
    try {
      const { NotificationService } =
        await import("../../../../lib/notification-service");
      await NotificationService.sendBookingCancellation(
        bookingId,
        currentUser.id,
      );

      logger.info("Cancellation notifications sent", {
        bookingId,
        cancelledBy: currentUser.id,
      });
    } catch (notificationError) {
      logger.error("Failed to send cancellation notification", {
        error:
          notificationError instanceof Error
            ? notificationError.message
            : String(notificationError),
        bookingId,
      });
      // Don't fail cancellation if notification fails
    }

    // Emit admin real-time event
    try {
      const User = (await import("../../../../models/User")).default;
      const customerData = (await User.findById(booking.customerId)
        .select("firstName lastName")
        .lean()) as { firstName?: string; lastName?: string } | null;
      const vendorData = (await User.findById(booking.vendorId)
        .select("businessName firstName lastName")
        .lean()) as {
        businessName?: string;
        firstName?: string;
        lastName?: string;
      } | null;
      const serviceData = (await (
        await import("../../../../models/Service")
      ).default
        .findById(booking.serviceId)
        .select("name")
        .lean()) as { name?: string } | null;

      adminEvents.emitBookingCancelled({
        bookingId: bookingId,
        customerId: booking.customerId.toString(),
        customerName: customerData
          ? `${customerData.firstName || ""} ${customerData.lastName || ""}`.trim() ||
            "Customer"
          : "Customer",
        vendorId: booking.vendorId.toString(),
        vendorName:
          vendorData?.businessName ||
          (vendorData
            ? `${vendorData.firstName || ""} ${vendorData.lastName || ""}`.trim() ||
              "Vendor"
            : "Vendor"),
        serviceId: booking.serviceId.toString(),
        serviceName: serviceData?.name || "Service",
        amount: booking.totalPrice,
        datetime: booking.datetime.toISOString(),
        status: "cancelled",
        paymentStatus: booking.paymentStatus,
        cancelledBy: currentUser.id,
        cancelledByType: currentUser.userType as
          | "customer"
          | "vendor"
          | "admin",
        reason: cancellationReason,
      });
    } catch (eventError) {
      logger.error("Failed to emit booking cancelled event", {
        bookingId,
        error:
          eventError instanceof Error ? eventError.message : String(eventError),
      });
      // Don't fail cancellation if event emission fails
    }

    return NextResponse.json({
      success: true,
      message: refundPercentage < 100
        ? `Booking cancelled. ${refundPercentage}% refund will be processed.`
        : "Booking cancelled successfully",
      booking: {
        id: booking._id.toString(),
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        refundStatus,
        refundPercentage,
        refundAmount,
      },
      cancellationPolicy: {
        hoursBeforeBooking: Math.round(hoursUntilBooking * 10) / 10,
        refundPercentage,
        policy: [
          { hours: "24+", refund: "100%" },
          { hours: "12-24", refund: "75%" },
          { hours: "4-12", refund: "50%" },
          { hours: "2-4", refund: "25%" },
          { hours: "<2", refund: "Not cancellable" },
        ],
      },
    });
  } catch (error) {
    const params = await context.params;
    logger.error("Cancel booking error:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      bookingId: params.id,
      userId: (
        request as unknown as { user?: { id: string; userType: string } }
      ).user?.id,
    });

    if (
      error instanceof NotFoundError ||
      error instanceof ValidationError ||
      error instanceof ConflictError
    ) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.constructor.name.replace("Error", "").toUpperCase(),
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      {
        error: "Failed to cancel booking",
        code: "BOOKING_CANCEL_ERROR",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

export const PATCH = requireAuth(cancelBookingHandler as any);
