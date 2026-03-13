import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { ValidationError, NotFoundError, ConflictError, apiErrorFromThrown } from "@/lib/errors";
import { z } from "zod";
import { sanitizeAndValidate } from "@/lib/validation";
import { serverLogger as logger } from "@/lib/logger";

// Validation schema for create order
const createOrderSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required"),
});

export const dynamic = "force-dynamic";

async function createOrderHandler(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const bodyData = rawBody ? JSON.parse(rawBody) : {};

    const validation = sanitizeAndValidate(createOrderSchema, bodyData);
    if (!validation.success) {
      throw new ValidationError(validation.error);
    }

    const { bookingId } = validation.data;
    const currentUser = (request as any).user;

    // Connect to database with error handling
    try {
      await connectDB();
    } catch (dbError) {
      logger.error("Database connection failed during payment order creation", {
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
    const Order = (await import("../../../../models/Order")).default;

    // Get booking WITHOUT populate first to check raw IDs
    const bookingRaw = (await Booking.findById(bookingId).lean()) as any;

    logger.info("Raw booking data", {
      bookingId,
      customerId: bookingRaw?.customerId,
      customerIdType: typeof bookingRaw?.customerId,
      currentUserId: currentUser.id,
      currentUserIdType: typeof currentUser.id,
      currentUserType: currentUser.userType,
    });

    // Get booking with populated service info
    const booking = await Booking.findById(bookingId)
      .populate("serviceId", "name price duration")
      .populate("vendorId", "businessName")
      .populate("customerId", "firstName lastName email");

    if (!booking) {
      throw new NotFoundError("Booking not found");
    }

    logger.info("Verifying booking ownership", {
      bookingCustomerId: booking.customerId,
      bookingCustomerIdType: typeof booking.customerId,
      rawCustomerId: bookingRaw?.customerId,
      currentUserId: currentUser.id,
      currentUserIdType: typeof currentUser.id,
      areEqual: booking.customerId === currentUser.id,
      currentUserType: currentUser.userType,
    });

    // Verify the current user is the customer for this booking
    // Use raw booking customerId (before populate) for comparison
    if (bookingRaw?.customerId?.toString() !== currentUser.id?.toString()) {
      logger.error("Booking ownership verification failed", {
        rawCustomerId: bookingRaw?.customerId,
        currentUserId: currentUser.id,
        bookingId,
      });
      throw new ValidationError("You can only pay for your own bookings");
    }

    // Check if booking is in a payable state
    if (booking.paymentStatus === "paid") {
      throw new ConflictError("This booking is already paid for");
    }

    if (booking.status === "cancelled") {
      throw new ConflictError("Cannot pay for cancelled booking");
    }

    // SECURITY: Only pending bookings can have payment orders created
    if (booking.status !== "pending") {
      throw new ConflictError(`Booking is in '${booking.status}' state. Only pending bookings can be paid.`);
    }

    // Check if an order already exists for this booking
    const existingOrder = await Order.findOne({ bookingId });
    if (existingOrder && existingOrder.status === "paid") {
      throw new ConflictError("Payment already completed for this booking");
    }

    // SECURITY: Rate limit - prevent rapid order creation for same booking
    // If a pending order was created within the last 30 seconds, reject
    if (existingOrder && existingOrder.status === "created") {
      const orderAge = Date.now() - new Date(existingOrder.createdAt).getTime();
      if (orderAge < 30000) { // 30 seconds
        logger.info("Rate limit: existing pending order is recent, returning it", {
          bookingId,
          orderId: existingOrder.razorpayOrderId,
          orderAgeMs: orderAge,
        });
        
        // Return the existing order instead of creating a new one
        return NextResponse.json({
          success: true,
          orderId: existingOrder.razorpayOrderId,
          amount: Math.round(existingOrder.amount * 100),
          currency: existingOrder.currency || "INR",
          key: process.env.RAZORPAY_KEY_ID,
          bookingDetails: {
            serviceName: (booking.serviceId as any)?.name || "Service",
            vendorName: (booking.vendorId as any)?.businessName || "Vendor",
            datetime: booking.datetime,
            displayPrice: booking.originalPrice || booking.totalPrice,
            discountAmount: booking.discountAmount || 0,
            gstAmount: (booking as any).gstAmount || 0,
            totalAmount: booking.totalPrice,
          },
        });
      }
    }

    // booking.totalPrice is now customerPayable (set during booking creation)
    // It includes: displayPrice - discount + GST
    const totalAmount = booking.totalPrice;

    // SECURITY: Verify the stored booking amount matches recalculation
    // This catches any post-creation DB manipulation
    if (booking.customerPayable && Math.abs(totalAmount - booking.customerPayable) > 0.01) {
      logger.error("SECURITY: Booking totalPrice doesn't match customerPayable", {
        bookingId,
        totalPrice: totalAmount,
        customerPayable: booking.customerPayable,
        difference: Math.abs(totalAmount - booking.customerPayable),
      });
      throw new ValidationError("Booking amount inconsistency detected. Please create a new booking.");
    }

    // SECURITY: Verify amount is positive and reasonable
    if (totalAmount <= 0 || totalAmount > 1000000) {
      logger.error("SECURITY: Invalid booking amount", {
        bookingId,
        totalAmount,
      });
      throw new ValidationError("Invalid booking amount");
    }

    // GST-based pricing breakdown (pulled from booking, calculated at creation)
    const displayPrice = booking.originalPrice || totalAmount;
    const discountAmount = booking.discountAmount || 0;
    const gstAmount = (booking as any).gstAmount || 0;

    // Convert to paise (smallest currency unit) and ensure it's an integer
    const amountInPaise = Math.round(totalAmount * 100);

    logger.info("Creating Razorpay order", {
      bookingId,
      customerId: currentUser.id,
      totalAmount,
      amountInPaise,
    });

    // Check Razorpay credentials first
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      console.error("[payments/create-order] Razorpay credentials missing");
      logger.error("Razorpay credentials are missing");
      return NextResponse.json(
        { error: "Payment gateway misconfigured", message: "Payment gateway is not configured. Please contact support." },
        { status: 500 },
      );
    }

    // Initialize Razorpay - using dynamic import for better Next.js compatibility
    let Razorpay: any;
    try {
      Razorpay = (await import("razorpay")).default;
      logger.info("Razorpay module loaded successfully");
    } catch (err) {
      logger.error("Failed to load Razorpay package", {
        error: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
      });
      return NextResponse.json(
        { error: "Payment gateway unavailable" },
        { status: 503 },
      );
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    // Create Razorpay order
    logger.info("Calling Razorpay API to create order", {
      amount: amountInPaise,
      currency: "INR",
    });

    let razorpayOrder;
    try {
      // Create a short receipt ID (max 40 chars)
      // Use last 12 chars of bookingId + shortened timestamp
      const shortBookingId = bookingId.slice(-12);
      const shortTimestamp = Date.now().toString().slice(-8);
      const receipt = `bk_${shortBookingId}_${shortTimestamp}`; // ~25 chars

      razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise, // Amount in paise (must be integer)
        currency: "INR",
        receipt,
        notes: {
          bookingId,
          customerId: bookingRaw!.customerId,
          vendorId: bookingRaw!.vendorId,
          serviceName: (booking.serviceId as any)?.name || "Service",
          bookingDate: booking.datetime.toISOString(),
        },
      });
      logger.info("Razorpay API response received", {
        orderId: razorpayOrder.id,
        status: razorpayOrder.status,
      });
    } catch (razorpayError: any) {
      console.error("[payments/create-order] Razorpay order creation failed:", {
        message: razorpayError?.message,
        statusCode: razorpayError?.statusCode,
        errorObj: razorpayError?.error,
      });
      logger.error("Razorpay order creation failed", {
        error: razorpayError.message,
        statusCode: razorpayError.statusCode,
        errorObj: razorpayError.error,
        stack: razorpayError.stack,
      });
      return NextResponse.json(
        {
          error: "Failed to create payment order",
          message: "Failed to create payment order. Please try again.",
          code: "RAZORPAY_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 500 },
      );
    }

    // Delete any existing pending order for this booking
    if (existingOrder && existingOrder.status === "created") {
      await Order.findByIdAndDelete(existingOrder._id);
    }

    // Save order to database
    const order = await Order.create({
      bookingId,
      customerId: bookingRaw!.customerId,
      vendorId: bookingRaw!.vendorId,
      amount: totalAmount,
      currency: "INR",
      razorpayOrderId: razorpayOrder.id,
      status: "created",
    });

    logger.info("Razorpay order created successfully", {
      orderId: razorpayOrder.id,
      bookingId,
      customerId: currentUser.id,
    });

    return NextResponse.json({
      success: true,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      key: process.env.RAZORPAY_KEY_ID,
      bookingDetails: {
        serviceName: (booking.serviceId as any)?.name || "Service",
        vendorName: (booking.vendorId as any)?.businessName || "Vendor",
        datetime: booking.datetime,
        displayPrice,
        discountAmount,
        gstAmount,
        totalAmount,
      },
    });
  } catch (error) {
    console.error("[payments/create-order] Unexpected error:", {
      message: (error as any)?.message,
      stack: (error as any)?.stack,
      userId: (request as any).user?.id,
    });
    logger.error("Payment order creation failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      userId: (request as any).user?.id,
    });

    if (
      error instanceof ValidationError ||
      error instanceof NotFoundError ||
      error instanceof ConflictError
    ) {
      return NextResponse.json(
        {
          error: error.message,
          message: error.message,
          code: error.constructor.name.replace("Error", "").toUpperCase(),
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode },
      );
    }

    return apiErrorFromThrown(error, "/api/payments/create-order");
  }
}

// Payment order creation only requires authentication
// Booking ownership is verified in the handler itself (line ~88-95)
export const POST = requireAuth(createOrderHandler);
