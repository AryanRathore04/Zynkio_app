import { NextRequest, NextResponse } from "next/server";
import { CouponService } from "@/lib/coupon-service";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth } from "@/lib/middleware";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limiter";

async function validateCouponHandler(request: NextRequest) {
  try {
    // Rate limit coupon validation to prevent brute-force attacks
    const rateLimitResult = await rateLimit(request, {
      maxRequests: 10,
      windowSeconds: 60,
    });
    if (!rateLimitResult.success) {
      return rateLimitResult.response;
    }

    const body = await request.json();
    const { couponCode, bookingDetails } = body;

    // Get customerId from authenticated user, NOT from request body
    const currentUser = (request as any).user;
    const customerId = currentUser.id;

    if (!couponCode || !bookingDetails) {
      return NextResponse.json(
        {
          success: false,
          error: "Coupon code and booking details are required",
        },
        { status: 400 },
      );
    }

    const result = await CouponService.validateCoupon(
      couponCode,
      customerId,
      bookingDetails,
    );

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error("Error validating coupon", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to validate coupon",
        ...(process.env.NODE_ENV !== "production" && { message: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

async function applyCouponHandler(request: NextRequest) {
  try {
    const body = await request.json();
    const { couponCode, bookingId } = body;

    // Get customerId from authenticated user, NOT from request body
    const currentUser = (request as any).user;
    const customerId = currentUser.id;

    if (!couponCode || !bookingId) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 },
      );
    }

    // Server-side recalculation of discount amount — never trust client value
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const Booking = (await import("@/models/Booking")).default;
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Booking not found" },
        { status: 404 },
      );
    }

    // Use the discount amount already validated and stored on the booking
    const serverDiscountAmount = booking.discountAmount || 0;
    if (serverDiscountAmount <= 0) {
      return NextResponse.json(
        { success: false, error: "No discount applicable for this booking" },
        { status: 400 },
      );
    }

    const result = await CouponService.applyCoupon(
      couponCode,
      customerId,
      bookingId,
      serverDiscountAmount,
    );

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error("Error applying coupon", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to apply coupon",
        ...(process.env.NODE_ENV !== "production" && { message: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

// Export with authentication requirement
export const POST = requireAuth(validateCouponHandler);
export const PUT = requireAuth(applyCouponHandler);
